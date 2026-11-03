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
      .select("id, status, guardian_email, player_name, reference_number")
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

    return {
      application: updated,
      statusChanged: current.status !== data.status,
      notificationPending: current.status !== data.status && Boolean(current.guardian_email),
    };
  });

const applicationFields =
  "id, reference_number, programme, player_name, date_of_birth, gender, position, current_school, current_class, guardian_name, guardian_relationship, guardian_phone, guardian_email, address, medical_notes, motivation, consent, status, status_changed_at, admin_notes, reviewer_id, parent_user_id, ai_assessment, ai_assessed_at, created_at, updated_at";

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
    return application;
  });

export const updateApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        applicationId: z.string().uuid(),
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
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const role = await getRole(context);
    if (role !== "admin" && role !== "owner") throw httpError(403, "Admin access required");
    const { applicationId, ...patch } = data;
    const { data: application, error } = await context.supabase
      .from("applications")
      .update({ ...patch, admin_notes: patch.admin_notes || null })
      .eq("id", applicationId)
      .select(applicationFields)
      .single();
    if (error || !application) throw new Error("Could not save application");
    return application;
  });
