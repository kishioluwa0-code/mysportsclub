import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { httpError } from "@/lib/http-error";
import { isSafeNotificationPath, isTrustedPushEndpoint } from "@/lib/push-endpoint";

const subscriptionSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine(isTrustedPushEndpoint, "Unsupported push service endpoint"),
  keys: z.object({
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(10).max(200),
  }),
});

const notificationSchema = z.object({
  title: z.string().trim().min(2).max(80),
  body: z.string().trim().min(2).max(240),
  url: z
    .string()
    .trim()
    .max(500)
    .refine(isSafeNotificationPath, "Notification URLs must be site-relative"),
  audience: z.enum(["public", "admin"]),
});

type AdminContext = { supabase: SupabaseClient<Database>; userId: string };

async function requireAdmin(context: AdminContext) {
  const { data, error } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
  if (error) throw new Error("Could not verify administrator access");
  if (!data) throw httpError(403, "Admin access required");
}

export const getPushConfig = createServerFn({ method: "GET" }).handler(async () => ({
  publicKey: process.env["VAPID_PUBLIC_KEY"] ?? null,
}));

export const savePublicPushSubscription = createServerFn({ method: "POST" })
  .inputValidator((data) => subscriptionSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        audience: "public",
        user_id: null,
        user_agent: null,
        disabled_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error("Could not save push subscription");
    return { ok: true };
  });

export const saveAdminPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => subscriptionSchema.parse(data))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        audience: "admin",
        user_id: context.userId,
        user_agent: null,
        disabled_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error("Could not save admin push subscription");
    return { ok: true };
  });

export const removePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ endpoint: subscriptionSchema.shape.endpoint }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .update({ disabled_at: new Date().toISOString() })
      .eq("endpoint", data.endpoint);
    if (error) throw new Error("Could not remove push subscription");
    return { ok: true };
  });

export const sendNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => notificationSchema.parse(data))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { createNotification } = await import("@/lib/push.server");
    return createNotification(data, data.audience, context.userId);
  });

export const listAdminNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("notifications")
      .select("id, title, body, url, audience, created_at")
      .eq("audience", "admin")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Could not load notifications");
    return data ?? [];
  });

export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: notifications, error } = await supabaseAdmin
      .from("notifications")
      .select("id, title, body, url, created_at, user_id")
      .eq("user_id", context.userId)
      .eq("audience", "public")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw new Error("Could not load your notifications");
    const ids = (notifications ?? []).map((notification) => notification.id);
    const { data: reads, error: readsError } = ids.length
      ? await supabaseAdmin
          .from("notification_reads")
          .select("notification_id, read_at")
          .eq("user_id", context.userId)
          .in("notification_id", ids)
          .limit(50)
      : { data: [], error: null };
    if (readsError) throw new Error("Could not load your notification read state");
    const readById = new Map((reads ?? []).map((read) => [read.notification_id, read.read_at]));
    return (notifications ?? []).map((notification) => ({
      ...notification,
      read_at: readById.get(notification.id) ?? null,
    }));
  });

export const markMyNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ notificationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: notification } = await supabaseAdmin
      .from("notifications")
      .select("id")
      .eq("id", data.notificationId)
      .eq("user_id", context.userId)
      .eq("audience", "public")
      .maybeSingle();
    if (!notification) throw httpError(404, "Notification not found");
    const { error } = await supabaseAdmin.from("notification_reads").upsert(
      {
        notification_id: data.notificationId,
        user_id: context.userId,
        read_at: new Date().toISOString(),
      },
      { onConflict: "notification_id,user_id" },
    );
    if (error) throw new Error("Could not mark notification as read");
    return { ok: true };
  });
