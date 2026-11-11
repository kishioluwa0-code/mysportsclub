import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { httpError } from "@/lib/http-error";
import {
  buildApplicationCompletenessReview,
  DOCUMENT_TYPES,
  requiredDocs,
} from "./application-checklist";
import type { CompletenessReview, DocType } from "./application-checklist";
export { DOCUMENT_TYPES, requiredDocs } from "./application-checklist";
export type { DocType } from "./application-checklist";

const docType = z.enum(Object.keys(DOCUMENT_TYPES) as [DocType, ...DocType[]]);

const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic"];

function sniffDocumentMime(bytes: Uint8Array): string | null {
  if (new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")) return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).join(",") === "137,80,78,71,13,10,26,10") return "image/png";
  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP"
  )
    return "image/webp";
  if (bytes.length >= 16 && new TextDecoder().decode(bytes.subarray(4, 8)) === "ftyp") {
    const majorBrand = new TextDecoder().decode(bytes.subarray(8, 12));
    const declaredBoxSize = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    ).getUint32(0, false);
    const boxEnd = declaredBoxSize >= 16 ? Math.min(declaredBoxSize, bytes.length) : bytes.length;
    const compatibleBrands = new Set<string>();
    for (let offset = 16; offset + 4 <= boxEnd; offset += 4) {
      compatibleBrands.add(new TextDecoder().decode(bytes.subarray(offset, offset + 4)));
    }
    const heicBrands = ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs"];
    if (heicBrands.includes(majorBrand) || heicBrands.some((brand) => compatibleBrands.has(brand)))
      return "image/heic";
  }
  return null;
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function findApplication(applicationId: string, reference: string) {
  const db = await admin();
  const { data } = await db
    .from("applications")
    .select("id, reference_number")
    .eq("id", applicationId)
    .eq("reference_number", reference)
    .maybeSingle();
  if (!data) throw new Error("Application not found");
  return db;
}

/** Public: a family uploading documents right after submitting (reference + id act as the key). */
export const requestApplicationUpload = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        applicationId: z.string().uuid(),
        reference: z.string().min(8).max(40),
        documentType: docType,
        filename: z.string().trim().min(1).max(180),
        mimeType: z.string().max(120),
        size: z.number().int().positive().max(20971520),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!ALLOWED.includes(data.mimeType)) throw new Error("Upload a PDF or photo (JPG, PNG, WEBP)");
    const db = await findApplication(data.applicationId, data.reference);
    const { enforcePublicIntakeRateLimit } = await import("./public-intake-rate-limit.server");
    await enforcePublicIntakeRateLimit(
      "application_upload",
      `application:${data.applicationId}`,
      20,
      3600,
    );
    const safe = data.filename
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .slice(-100);
    const path = `${data.applicationId}/${crypto.randomUUID()}-${safe}`;
    const { data: signed, error } = await db.storage
      .from("application-documents")
      .createSignedUploadUrl(path);
    if (error || !signed) throw new Error("Could not prepare upload");
    const { error: ticketError } = await db.from("application_upload_tickets").insert({
      application_id: data.applicationId,
      document_type: data.documentType,
      storage_path: path,
      original_filename: data.filename,
      expected_mime_type: data.mimeType,
      expected_size: data.size,
    });
    if (ticketError) throw new Error("Could not prepare upload");
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: expired } = await db
      .from("application_upload_tickets")
      .select("id")
      .lt("expires_at", cutoff)
      .limit(100);
    if (expired?.length) {
      await db
        .from("application_upload_tickets")
        .delete()
        .in(
          "id",
          expired.map((ticket) => ticket.id),
        );
    }
    return { path, token: signed.token };
  });

export const completeApplicationUpload = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        applicationId: z.string().uuid(),
        reference: z.string().min(8).max(40),
        path: z.string().max(400),
        documentType: docType,
        filename: z.string().max(180),
        mimeType: z.string().max(120),
        size: z.number().int().positive(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!data.path.startsWith(`${data.applicationId}/`)) throw new Error("Invalid upload");
    const db = await findApplication(data.applicationId, data.reference);
    const { data: ticket, error: ticketError } = await db
      .from("application_upload_tickets")
      .select("*")
      .eq("application_id", data.applicationId)
      .eq("storage_path", data.path)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (ticketError || !ticket) throw new Error("Upload expired or was not requested");
    if (
      ticket.document_type !== data.documentType ||
      ticket.original_filename !== data.filename ||
      ticket.expected_mime_type !== data.mimeType ||
      Number(ticket.expected_size) !== data.size
    )
      throw new Error("Uploaded file does not match its request");

    const storage = db.storage.from("application-documents");
    const { data: objectInfo, error: infoError } = await storage.info(data.path);
    if (infoError || !objectInfo) throw new Error("Uploaded file could not be verified");
    const actualSize = Number(objectInfo.size ?? objectInfo.metadata?.size);
    const actualMime = objectInfo.contentType ?? objectInfo.metadata?.mimetype;
    if (
      !Number.isSafeInteger(actualSize) ||
      actualSize !== Number(ticket.expected_size) ||
      actualSize > 20971520 ||
      actualMime !== ticket.expected_mime_type
    )
      throw new Error("Uploaded file does not match the requested size or type");

    const { data: signed, error: signedError } = await storage.createSignedUrl(data.path, 60);
    if (signedError || !signed) throw new Error("Uploaded file could not be verified");
    const response = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-4095" } });
    if (!response.ok || !response.body) throw new Error("Uploaded file could not be verified");
    const reader = response.body.getReader();
    const { value: prefix } = await reader.read();
    await reader.cancel();
    if (!prefix || sniffDocumentMime(prefix) !== ticket.expected_mime_type)
      throw new Error("Uploaded file contents do not match the declared type");

    const { error } = await db.from("application_documents").upsert(
      {
        application_id: data.applicationId,
        document_type: ticket.document_type,
        storage_path: data.path,
        original_filename: ticket.original_filename,
        mime_type: ticket.expected_mime_type,
        size_bytes: Number(ticket.expected_size),
      },
      { onConflict: "storage_path" },
    );
    if (error) throw new Error("Could not save document");
    const { data: completed, error: completeError } = await db
      .from("application_upload_tickets")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", ticket.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (completeError)
      throw new Error("Document saved, but upload confirmation could not be finalized");
    if (!completed) {
      const { data: current } = await db
        .from("application_upload_tickets")
        .select("status")
        .eq("id", ticket.id)
        .maybeSingle();
      if (current?.status !== "completed")
        throw new Error("Document saved, but upload confirmation could not be finalized");
    }
    return { ok: true };
  });

async function requireAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
  if (!data) throw httpError(403, "Admin access required");
}

async function requireActiveAccount(context: {
  supabase: SupabaseClient<Database>;
  userId: string;
}) {
  const { data, error } = await context.supabase.rpc("is_user_active", {
    _user_id: context.userId,
  });
  if (error) throw new Error("Could not verify account access");
  if (!data) throw httpError(403, "This account is suspended");
}

const PROGRESS = ["submitted", "under_review", "shortlisted", "accepted"] as const;
const ACTIVE_APPLICATION_STATUSES = ["submitted", "under_review", "shortlisted"] as const;

/** Parent portal: account-linked applications are available immediately after password sign-in. */
export const getMyPortal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireActiveAccount(context);
    const email = String((context.claims as { email?: string }).email ?? "").toLowerCase();
    if (!email) throw new Error("No email on account");
    const db = await admin();
    const applicationFields =
      "id, reference_number, programme, application_type, desired_start_term, academic_notes, child_id, player_name, status, status_changed_at, created_at, guardian_name, guardian_phone, guardian_email, address, date_of_birth, medical_notes, consent";
    const { data: linked } = await db
      .from("applications")
      .select(applicationFields)
      .eq("parent_user_id", context.userId)
      .order("created_at", { ascending: false });
    const apps = linked ?? [];
    if (apps.length === 0) return { approved: false, email, applications: [] };
    const ids = apps.map((a) => a.id);
    const childIds = apps.map((a) => a.child_id).filter((id): id is string => Boolean(id));
    const { data: docs } = ids.length
      ? await db
          .from("application_documents")
          .select("id, application_id, document_type, original_filename, created_at")
          .in("application_id", ids)
      : { data: [] };
    const { data: children } = childIds.length
      ? await db
          .from("academy_children")
          .select(
            "id, application_id, full_name, date_of_birth, programme, current_school, current_class, status",
          )
          .in("id", childIds)
      : { data: [] };
    const { data: academicRecords } = childIds.length
      ? await db
          .from("child_academic_records")
          .select(
            "id, child_id, academic_year, school_name, class_level, subjects, result_summary, report_document_id",
          )
          .in("child_id", childIds)
          .order("academic_year", { ascending: false })
      : { data: [] };
    return {
      approved: true,
      email,
      applications: (apps ?? []).map((a) => {
        const mine = (docs ?? []).filter((d) => d.application_id === a.id);
        const have = new Set(mine.map((d) => d.document_type));
        const outstanding: string[] = requiredDocs(a.programme)
          .filter((t) => !have.has(t))
          .map((t) => DOCUMENT_TYPES[t]);
        if (!a.date_of_birth) outstanding.push("Player's date of birth");
        if (!a.address) outstanding.push("Home address");
        return {
          ...a,
          documents: mine,
          child: children?.find((child) => child.id === a.child_id)
            ? {
                ...children.find((child) => child.id === a.child_id),
                academic_records: (academicRecords ?? []).filter(
                  (record) => record.child_id === a.child_id,
                ),
              }
            : null,
          outstanding,
          step: Math.max(0, PROGRESS.indexOf(a.status as never)),
        };
      }),
    };
  });

export const updateMyContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        applicationId: z.string().uuid(),
        guardian_phone: z.string().trim().min(7).max(30),
        address: z.string().trim().max(300),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireActiveAccount(context);
    const email = String((context.claims as { email?: string }).email ?? "").toLowerCase();
    const db = await admin();
    const { data: app } = await db
      .from("applications")
      .select("id, reference_number, guardian_email, parent_user_id")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (
      !app ||
      (app.parent_user_id !== context.userId && app.guardian_email?.toLowerCase() !== email)
    )
      throw new Error("Not your application");
    const { error } = await db
      .from("applications")
      .update({ guardian_phone: data.guardian_phone, address: data.address || null })
      .eq("id", data.applicationId);
    if (error) throw new Error("Could not update details");
    return { ok: true };
  });

/** Staff: signed links to an applicant's uploaded files. */
export const getApplicationDocuments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ applicationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isStaff, error: roleError } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (roleError) throw new Error("Could not verify staff access");
    if (!isStaff) throw httpError(403, "Staff access required");
    const { data: docs, error } = await context.supabase
      .from("application_documents")
      .select("*")
      .eq("application_id", data.applicationId)
      .order("created_at");
    if (error) throw new Error("Could not load documents");
    return Promise.all(
      (docs ?? []).map(async (d) => {
        const { data: s } = await context.supabase.storage
          .from("application-documents")
          .createSignedUrl(d.storage_path, 600);
        return {
          id: d.id,
          type: d.document_type,
          label: DOCUMENT_TYPES[d.document_type as DocType] ?? d.document_type,
          filename: d.original_filename,
          size: d.size_bytes,
          created_at: d.created_at,
          url: s?.signedUrl ?? null,
        };
      }),
    );
  });

export const reviewApplicationCompleteness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ applicationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<CompletenessReview & { assessed_at: string }> => {
    const { data: isStaff, error: roleError } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (roleError) throw new Error("Could not verify staff access");
    if (!isStaff) throw httpError(403, "Staff access required");
    const { data: app, error: appError } = await context.supabase
      .from("applications")
      .select(
        "id, programme, player_name, date_of_birth, guardian_phone, guardian_email, address, motivation, consent",
      )
      .eq("id", data.applicationId)
      .maybeSingle();
    if (appError) throw new Error("Could not load application details");
    if (!app) throw httpError(404, "Application not found");
    const { data: docs, error: documentsError } = await context.supabase
      .from("application_documents")
      .select("document_type")
      .eq("application_id", app.id);
    if (documentsError) throw new Error("Could not load uploaded document types");

    const result = buildApplicationCompletenessReview({
      programme: app.programme,
      player_name: app.player_name,
      date_of_birth: app.date_of_birth,
      guardian_phone: app.guardian_phone,
      guardian_email: app.guardian_email,
      address: app.address,
      motivation: app.motivation,
      consent: app.consent,
      uploadedDocumentTypes: (docs ?? []).map((document) => document.document_type as DocType),
    });
    const assessed_at = new Date().toISOString();
    const db = await admin();
    const { error: saveError } = await db
      .from("applications")
      .update({ ai_assessment: result as Json, ai_assessed_at: assessed_at })
      .eq("id", app.id);
    if (saveError) throw new Error("Could not save the application completeness review");
    return { ...result, assessed_at };
  });

/** Public: submit an application; returns id + reference so the family can upload documents next. */
export const submitApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        programme: z.string().trim().min(2).max(120),
        player_name: z.string().trim().min(2).max(120),
        date_of_birth: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable(),
        gender: z.string().max(20).nullable(),
        position: z.string().max(60).nullable(),
        current_school: z.string().max(150).nullable(),
        current_class: z.string().max(40).nullable(),
        guardian_name: z.string().trim().min(2).max(120),
        guardian_relationship: z.string().max(40).nullable(),
        guardian_phone: z.string().trim().min(7).max(30),
        guardian_email: z.string().trim().toLowerCase().email().max(255),
        address: z.string().max(300).nullable(),
        medical_notes: z.string().max(1000).nullable(),
        motivation: z.string().max(1500).nullable(),
        consent: z.literal(true),
        application_type: z.enum(["standard", "play_study"]),
        desired_start_term: z.string().trim().max(80).nullable(),
        academic_notes: z.string().trim().max(3000).nullable(),
        academic_records: z
          .array(
            z.object({
              academic_year: z.string().trim().max(40),
              school_name: z.string().trim().max(180),
              class_level: z.string().trim().max(80),
              subjects: z.string().trim().max(1000).nullable(),
              result_summary: z.string().trim().max(2000).nullable(),
            }),
          )
          .max(8),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const authenticatedEmail = String(context.claims.email ?? "")
      .trim()
      .toLowerCase();
    if (!authenticatedEmail || data.guardian_email !== authenticatedEmail)
      throw httpError(403, "Guardian email must match the signed-in parent account");
    const { enforcePublicIntakeRateLimit } = await import("./public-intake-rate-limit.server");
    const identifier = data.guardian_email
      ? `email:${data.guardian_email}`
      : `phone:${data.guardian_phone.replace(/\D/g, "")}`;
    await enforcePublicIntakeRateLimit("application", identifier, 5, 3600);
    const db = await admin();
    const byAccount = await db
      .from("applications")
      .select("id, reference_number, status, player_name")
      .eq("parent_user_id", context.userId)
      .in("status", [...ACTIVE_APPLICATION_STATUSES])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (byAccount.error) throw new Error("Could not verify existing applications");
    const byEmail =
      !byAccount.data && data.guardian_email
        ? await db
            .from("applications")
            .select("id, reference_number, status, player_name")
            .eq("guardian_email", data.guardian_email.toLowerCase())
            .in("status", [...ACTIVE_APPLICATION_STATUSES])
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : { data: null, error: null };
    if (byEmail.error) throw new Error("Could not verify existing applications");
    const existing = byAccount.data ?? byEmail.data;
    if (existing) {
      throw new Error(
        `You already have an application in progress for ${existing.player_name} (${existing.reference_number}). Open the Parent portal to continue tracking it.`,
      );
    }
    const { data: prog, error: programmeError } = await db
      .from("programmes")
      .select("name")
      .eq("name", data.programme)
      .eq("is_published", true)
      .maybeSingle();
    if (programmeError) throw new Error("Could not verify the selected programme");
    if (!prog) throw new Error("Choose a valid programme");
    const { academic_records, ...applicationData } = data;
    const { data: row, error } = await db
      .from("applications")
      .insert({
        ...applicationData,
        parent_user_id: context.userId,
        guardian_email: authenticatedEmail,
        status: "submitted",
      })
      .select("id, reference_number")
      .single();
    if (error || !row) throw new Error("Could not submit application");

    let linkedChildId: string | null = null;
    try {
      const { data: child, error: childError } = await db
        .from("academy_children")
        .upsert(
          {
            parent_user_id: context.userId,
            application_id: row.id,
            full_name: data.player_name,
            date_of_birth: data.date_of_birth,
            programme: data.programme,
            current_school: data.current_school,
            current_class: data.current_class,
            status: "applicant",
          },
          { onConflict: "application_id" },
        )
        .select("id")
        .single();
      if (childError || !child) throw new Error("Could not create the linked child record");
      linkedChildId = child.id;
      const { error: linkError } = await db
        .from("applications")
        .update({ child_id: child.id })
        .eq("id", row.id);
      if (linkError) throw new Error("Could not link the child record to the application");
      if (academic_records.length) {
        const { error: recordsError } = await db.from("child_academic_records").upsert(
          academic_records.map((record) => ({ ...record, child_id: child.id })),
          { onConflict: "child_id,academic_year" },
        );
        if (recordsError) throw new Error("Could not save academic records");
      }
    } catch (error) {
      const { data: childForCleanup } = await db
        .from("academy_children")
        .select("id")
        .eq("application_id", row.id)
        .maybeSingle();
      const childId = linkedChildId ?? childForCleanup?.id;
      if (childId) {
        const { error: recordsCleanupError } = await db
          .from("child_academic_records")
          .delete()
          .eq("child_id", childId);
        const { error: childCleanupError } = await db
          .from("academy_children")
          .delete()
          .eq("id", childId)
          .eq("parent_user_id", context.userId);
        if (recordsCleanupError || childCleanupError) {
          console.error("[Applications] Could not fully roll back child records", {
            applicationId: row.id,
            childId,
            recordsCleanupError,
            childCleanupError,
          });
        }
      }
      const { error: applicationCleanupError } = await db
        .from("applications")
        .delete()
        .eq("id", row.id)
        .eq("parent_user_id", context.userId);
      if (applicationCleanupError) {
        console.error("[Applications] Could not roll back a failed application submission", {
          applicationId: row.id,
          error: applicationCleanupError,
        });
      }
      throw error;
    }
    void import("./push.server").then(({ notifyAdmins }) =>
      notifyAdmins({
        title: "New academy application",
        body: `${data.player_name} submitted an application for ${data.programme}.`,
        url: "/dashboard",
      }),
    );
    return row;
  });
