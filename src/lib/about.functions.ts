/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanHtml } from "./html-sanitizer";
import { httpError } from "@/lib/http-error";

export type AboutSection = {
  id: string;
  section_key: string;
  sort: number;
  layout: "hero" | "content" | "split" | "cards" | "cta";
  eyebrow: string | null;
  title: string;
  body_html: string;
  image_path: string | null;
  image_alt: string | null;
  image_url: string | null;
  hero_media_kind: "image" | "slider" | "video" | "none";
  hero_video_path: string | null;
  hero_video_url: string | null;
  hero_autoplay: boolean;
  bg_color: string;
  text_color: string;
  accent_color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  gallery: AboutSectionMedia[];
  card_media_paths: string[];
  card_media_urls: string[];
  card_titles: string[];
};
export type AboutSectionMedia = {
  id: string;
  section_id: string;
  sort: number;
  storage_path: string;
  image_alt: string | null;
  image_url: string | null;
  is_active: boolean;
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
async function signImages(paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((x): x is string => !!x))];
  const map = new Map<string, string>();
  if (!list.length) return map;
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
    const base = process.env["SUPABASE_URL"];
    if (base)
      for (const path of list) map.set(path, `${base}/storage/v1/object/public/site-media/${path}`);
    return map;
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from("site-media")
    .createSignedUrls(list, 60 * 60 * 24 * 7);
  if (error) throw new Error("Could not create signed Supabase media URLs");
  for (const row of data ?? []) if (row.path && row.signedUrl) map.set(row.path, row.signedUrl);
  return map;
}
const path = z
  .string()
  .max(300)
  .regex(/^about\/[A-Za-z0-9._\-/]+$/)
  .nullable()
  .optional()
  .transform((v) => v || null);

async function hydrate(rows: any[]): Promise<AboutSection[]> {
  const ids = rows.map((row) => row.id).filter(Boolean);
  const client = publicClient() as any;
  const { data: mediaRows } = ids.length
    ? await client
        .from("about_section_media")
        .select("id,section_id,sort,storage_path,image_alt,is_active")
        .in("section_id", ids)
        .order("sort")
        .order("created_at")
    : { data: [] };
  const media = mediaRows ?? [];
  const cardPaths = rows.flatMap((row) =>
    Array.isArray(row.card_media_paths) ? row.card_media_paths : [],
  );
  const urls = await signImages([
    ...rows.flatMap((row) => [row.image_path, row.hero_video_path]),
    ...media.map((row: any) => row.storage_path),
    ...cardPaths,
  ]);
  const bySection = new Map<string, AboutSectionMedia[]>();
  for (const row of media) {
    const item = { ...row, image_url: urls.get(row.storage_path) ?? null } as AboutSectionMedia;
    bySection.set(row.section_id, [...(bySection.get(row.section_id) ?? []), item]);
  }
  return rows.map((row) => ({
    ...row,
    body_html: cleanHtml(row.body_html ?? ""),
    image_url: row.image_path ? (urls.get(row.image_path) ?? null) : null,
    hero_video_url: row.hero_video_path ? (urls.get(row.hero_video_path) ?? null) : null,
    gallery: bySection.get(row.id) ?? [],
    card_media_paths: Array.isArray(row.card_media_paths) ? row.card_media_paths : [],
    card_media_urls: (Array.isArray(row.card_media_paths) ? row.card_media_paths : [])
      .map((path: string) => urls.get(path) ?? "")
      .filter(Boolean),
    card_titles: Array.isArray(row.card_titles) ? row.card_titles : [],
  }));
}

export const getAboutSections = createServerFn({ method: "GET" }).handler(
  async (): Promise<AboutSection[]> => {
    const { data, error } = await (publicClient() as any)
      .from("about_sections")
      .select("*")
      .eq("is_active", true)
      .order("sort")
      .limit(30);
    if (error) throw new Error(error.message);
    return hydrate(data ?? []);
  },
);

async function requireAdmin(context: any) {
  const { data } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
  if (!data) throw httpError(403, "Admin access required");
}

export const listAboutAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data, error } = await (context.supabase as any)
      .from("about_sections")
      .select("*")
      .order("sort");
    if (error) throw new Error(error.message);
    return hydrate(data ?? []);
  });

export const saveAboutSection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        section_key: z
          .string()
          .trim()
          .min(2)
          .max(80)
          .regex(/^[a-z0-9-]+$/),
        sort: z.number().int().min(0).max(999),
        layout: z.enum(["hero", "content", "split", "cards", "cta"]),
        eyebrow: z.string().trim().max(120).nullable().optional(),
        title: z.string().trim().min(2).max(180),
        body_html: z.string().max(100000),
        image_path: path,
        image_alt: z.string().trim().max(180).nullable().optional(),
        hero_media_kind: z.enum(["image", "slider", "video", "none"]).default("image"),
        hero_video_path: path,
        hero_autoplay: z.boolean().default(true),
        bg_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        text_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        is_active: z.boolean(),
        card_media_paths: z.array(path).max(3).default([]),
        card_titles: z.array(z.string().trim().max(100)).max(3).default([]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { id, ...rest } = data;
    const row = {
      ...rest,
      body_html: cleanHtml(rest.body_html),
      updated_at: new Date().toISOString(),
    };
    const result = id
      ? await (context.supabase as any).from("about_sections").update(row).eq("id", id)
      : await (context.supabase as any).from("about_sections").insert(row);
    if (result.error)
      throw new Error(
        result.error.code === "23505"
          ? "That section key already exists"
          : result.error.message || "Could not save About section",
      );
    return { ok: true };
  });

export const deleteAboutSection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any)
      .from("about_sections")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error("Could not delete About section");
    return { ok: true };
  });

export const saveAboutSectionMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        section_id: z.string().uuid(),
        sort: z.number().int().min(0).max(999),
        storage_path: path,
        image_alt: z.string().trim().max(180).nullable().optional(),
        is_active: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { id, ...row } = data;
    const result = id
      ? await (context.supabase as any)
          .from("about_section_media")
          .update(row)
          .eq("id", id)
          .select("id")
          .maybeSingle()
      : await (context.supabase as any)
          .from("about_section_media")
          .insert(row)
          .select("id")
          .single();
    if (result.error) throw new Error(result.error.message || "Could not save About image");
    return { ok: true, id: result.data?.id ?? id };
  });

export const deleteAboutSectionMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any)
      .from("about_section_media")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error("Could not delete About image");
    return { ok: true };
  });
