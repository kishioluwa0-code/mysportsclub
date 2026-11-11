import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { httpError } from "@/lib/http-error";

const statusSchema = z.enum(["submitted", "under_review", "shortlisted", "accepted", "declined"]);

async function getRole(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data: isStaff, error: staffError } = await context.supabase.rpc("is_staff", {
    _user_id: context.userId,
  });
  if (staffError) throw new Error("Could not verify staff access");
  if (!isStaff) throw httpError(403, "Staff access required");

  const { data, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId);
  if (error) throw new Error("Could not verify staff access");
  const roles = (data ?? []).map((row: { role: string }) => row.role);
  const role = roles.includes("owner")
    ? "owner"
    : roles.includes("admin")
      ? "admin"
      : roles.includes("coach")
        ? "coach"
        : null;
  if (!role) throw httpError(403, "Staff access required");
  return role;
}

export const getStaffDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await getRole(context);
    const [recent, total, accepted, declined] = await Promise.all([
      context.supabase
        .from("applications")
        .select("id, status, created_at, player_name, programme, current_school, guardian_email")
        .order("created_at", { ascending: false })
        .limit(12),
      context.supabase.from("applications").select("id", { count: "exact", head: true }),
      context.supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("status", "accepted"),
      context.supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("status", "declined"),
    ]);
    if (recent.error || total.error || accepted.error || declined.error)
      throw new Error("Could not load dashboard");

    const totalCount = total.count ?? 0;
    const acceptedCount = accepted.count ?? 0;
    const declinedCount = declined.count ?? 0;
    return {
      recent: recent.data ?? [],
      stats: {
        total: totalCount,
        accepted: acceptedCount,
        declined: declinedCount,
        pending: Math.max(0, totalCount - acceptedCount - declinedCount),
      },
    };
  });

export const updateApplicationReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        applicationId: z.string().uuid(),
        status: statusSchema,
        reviewerId: z.string().uuid().nullable(),
        adminNotes: z.string().trim().max(3000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const role = await getRole(context);
    if (role !== "admin" && role !== "owner") throw httpError(403, "Admin access required");

    const { data: current, error: currentError } = await context.supabase
      .from("applications")
      .select("id, status, guardian_email, parent_user_id, player_name, reference_number")
      .eq("id", data.applicationId)
      .single();
    if (currentError || !current) throw new Error("Application not found");

    const { data: updated, error } = await context.supabase
      .from("applications")
      .update({
        status: data.status,
        reviewer_id: data.reviewerId,
        admin_notes: data.adminNotes || null,
      })
      .eq("id", data.applicationId)
      .select("*")
      .single();
    if (error || !updated) throw new Error("Could not update application");
    if (current.status !== data.status && current.parent_user_id) {
      void import("@/lib/push.server").then(({ notifyApplicant }) =>
        notifyApplicant(current.parent_user_id!, {
          title: data.status === "accepted" ? "Application approved" : "Application status updated",
          body:
            data.status === "declined"
              ? `The application for ${current.player_name} was not successful this time. Open your Parent portal for details.`
              : `The application for ${current.player_name} is now ${data.status.replaceAll("_", " ")}. Open your Parent portal for details.`,
          url: "/portal",
        }),
      );
    }

    return {
      application: updated,
      statusChanged: current.status !== data.status,
      notificationPending: current.status !== data.status && Boolean(current.guardian_email),
    };
  });

const applicationFields =
  "id, reference_number, programme, application_type, desired_start_term, academic_notes, child_id, player_name, date_of_birth, gender, position, current_school, current_class, guardian_name, guardian_relationship, guardian_phone, guardian_email, address, medical_notes, motivation, consent, status, status_changed_at, admin_notes, reviewer_id, parent_user_id, ai_assessment, ai_assessed_at, created_at, updated_at";

export const listApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await getRole(context);
    const { data, error } = await context.supabase
      .from("applications")
      .select(applicationFields)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Could not load applications");
    return data ?? [];
  });

export const getApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ applicationId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await getRole(context);
    const { data: application, error } = await context.supabase
      .from("applications")
      .select(applicationFields)
      .eq("id", data.applicationId)
      .single();
    if (error || !application) throw new Error("Application not found");
    const { data: child } = application.child_id
      ? await context.supabase
          .from("academy_children")
          .select(
            "id, application_id, full_name, date_of_birth, programme, current_school, current_class, status",
          )
          .eq("id", application.child_id)
          .maybeSingle()
      : { data: null };
    const { data: academic_records } = child
      ? await context.supabase
          .from("child_academic_records")
          .select(
            "id, child_id, academic_year, school_name, class_level, subjects, result_summary, report_document_id",
          )
          .eq("child_id", child.id)
          .order("academic_year", { ascending: false })
      : { data: [] };
    return {
      ...application,
      child: child ? { ...child, academic_records: academic_records ?? [] } : null,
    };
  });

export const updateApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        applicationId: z.string().uuid(),
        application_type: z.enum(["standard", "play_study"]),
        desired_start_term: z.string().trim().max(80).nullable(),
        academic_notes: z.string().trim().max(3000),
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
        guardian_email: z.string().trim().toLowerCase().email().max(255).nullable(),
        address: z.string().max(300).nullable(),
        medical_notes: z.string().max(1000).nullable(),
        motivation: z.string().max(1500).nullable(),
        status: statusSchema,
        reviewer_id: z.string().uuid().nullable(),
        admin_notes: z.string().trim().max(3000),
        academic_records: z
          .array(
            z.object({
              id: z.string().uuid().optional(),
              academic_year: z.string().trim().max(40),
              school_name: z.string().trim().max(180),
              class_level: z.string().trim().max(80),
              subjects: z.string().trim().max(1000).nullable(),
              result_summary: z.string().trim().max(2000).nullable(),
            }),
          )
          .max(8),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const role = await getRole(context);
    if (role !== "admin" && role !== "owner") throw httpError(403, "Admin access required");
    const { applicationId, academic_records, ...patch } = data;
    const { data: previous } = await context.supabase
      .from("applications")
      .select("id, status, parent_user_id, player_name")
      .eq("id", applicationId)
      .maybeSingle();
    const { data: application, error } = await context.supabase
      .from("applications")
      .update({ ...patch, admin_notes: patch.admin_notes || null })
      .eq("id", applicationId)
      .select(applicationFields)
      .single();
    if (error || !application) throw new Error("Could not save application");
    if (application.child_id) {
      const { data: childUpdated, error: childError } = await context.supabase
        .from("academy_children")
        .update({
          full_name: application.player_name,
          date_of_birth: application.date_of_birth,
          programme: application.programme,
          current_school: application.current_school,
          current_class: application.current_class,
          status: application.status === "accepted" ? "active" : "applicant",
        })
        .eq("id", application.child_id)
        .select("id")
        .maybeSingle();
      if (childError || !childUpdated)
        throw new Error("Application saved, but its linked child record could not be updated");
      if (academic_records.length) {
        const { data: existingRecords, error: existingRecordsError } = await context.supabase
          .from("child_academic_records")
          .select("id")
          .eq("child_id", application.child_id);
        if (existingRecordsError)
          throw new Error("Application saved, but academic records could not be loaded");
        const existingRecordIds = new Set((existingRecords ?? []).map((record) => record.id));
        for (const record of academic_records) {
          const { id, ...values } = record;
          if (id) {
            if (!existingRecordIds.has(id))
              throw httpError(400, "Academic record does not belong to this application");
            const { data: updatedRecord, error: updateError } = await context.supabase
              .from("child_academic_records")
              .update(values)
              .eq("id", id)
              .eq("child_id", application.child_id)
              .select("id")
              .maybeSingle();
            if (updateError || !updatedRecord)
              throw new Error("Application saved, but an academic record could not be updated");
          } else {
            const { error: insertError } = await context.supabase
              .from("child_academic_records")
              .insert({ ...values, child_id: application.child_id });
            if (insertError)
              throw new Error("Application saved, but an academic record could not be added");
          }
        }
      }
    }
    if (previous && previous.status !== application.status && previous.parent_user_id) {
      void import("@/lib/push.server").then(({ notifyApplicant }) =>
        notifyApplicant(previous.parent_user_id!, {
          title:
            application.status === "accepted"
              ? "Application approved"
              : "Application status updated",
          body:
            application.status === "declined"
              ? `The application for ${application.player_name} was not successful this time. Open your Parent portal for details.`
              : `The application for ${application.player_name} is now ${application.status.replaceAll("_", " ")}. Open your Parent portal for details.`,
          url: "/portal",
        }),
      );
    }
    return application;
  });
