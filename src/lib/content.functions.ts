/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanHtml } from "./html-sanitizer";
import { httpError } from "@/lib/http-error";

export type SplashSlide = {
  id: string;
  sort: number;
  kind: string;
  title: string | null;
  subtitle: string | null;
  image_path: string | null;
  image_url: string | null;
  video_path?: string | null;
  video_url?: string | null;
  youtube_url?: string | null;
  media_kind?: string;
  alt_text?: string | null;
  link_url?: string | null;
  bg_color: string;
  is_active: boolean;
  created_at: string | null;
};
export type NewsItem = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  view_count: number;
  body_html?: string | null;
  category: string;
  tags?: string[];
  seo_keywords?: string | null;
  author: string | null;
  is_featured: boolean;
  published: boolean;
  published_at: string | null;
  cover_path: string | null;
  cover_url: string | null;
  meta_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  social_image_path: string | null;
  social_image_url: string | null;
  cover_fit: "contain" | "cover";
  cover_position: string;
  gallery: NewsMedia[];
  seo_author: string | null;
  article_section: string | null;
  schema_publisher: string | null;
};
export type NewsAdminSummary = Pick<
  NewsItem,
  "id" | "slug" | "title" | "category" | "published" | "published_at" | "is_featured"
>;
export type NewsMedia = {
  id: string;
  post_id: string;
  sort: number;
  kind: "image" | "video" | "youtube";
  storage_path: string | null;
  external_url: string | null;
  alt_text: string | null;
  caption: string | null;
  mime_type: string | null;
  media_url: string | null;
};
export type SocialFeed = {
  id: string;
  platform: "youtube" | "instagram" | "facebook";
  label: string;
  source_url: string;
  is_active: boolean;
  display_limit: number;
  sort: number;
  items: SocialFeedItem[];
};
export type SocialFeedItem = {
  id?: string;
  feed_id?: string;
  title: string;
  video_url: string;
  thumbnail_url: string | null;
  sort: number;
  is_active: boolean;
};
export type GalleryMedia = {
  id: string;
  title: string;
  caption: string | null;
  category: string;
  kind: "image" | "video" | "youtube";
  storage_path: string | null;
  external_url: string | null;
  mime_type: string | null;
  sort: number;
  is_active: boolean;
  is_hero: boolean;
  media_url: string | null;
  created_at: string;
};
export type GalleryHeroSettings = {
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
};
export const DEFAULT_GALLERY_HERO: GalleryHeroSettings = {
  eyebrow: "Media",
  title: "Matchday & Campus Gallery",
  body: "Staff managed local images and videos, plus approved YouTube highlights. Select any item to open the lightbox.",
  cta: "Explore Gallery",
};

function youtubeId(url: string | null | undefined) {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i,
  );
  return match?.[1] ?? null;
}

function hydrateSocialFeedRows(rows: any[], itemRows: any[] = []): SocialFeed[] {
  const byFeed = new Map<string, SocialFeedItem[]>();
  for (const row of itemRows) {
    const thumbnail =
      row.thumbnail_url ||
      (youtubeId(row.video_url)
        ? `https://i.ytimg.com/vi/${youtubeId(row.video_url)}/hqdefault.jpg`
        : null);
    const item = { ...row, thumbnail_url: thumbnail } as SocialFeedItem;
    byFeed.set(row.feed_id, [...(byFeed.get(row.feed_id) ?? []), item]);
  }
  return rows.map((row) => ({ ...row, items: byFeed.get(row.id) ?? [] }));
}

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

async function signPaths(paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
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
  for (const r of data ?? []) if (r.path && r.signedUrl) map.set(r.path, r.signedUrl);
  return map;
}

async function hydrateHtml(html: string | null | undefined) {
  if (!html) return html ?? null;
  const paths = [...html.matchAll(/data-storage-path=["']([^"']+)["']/g)].map((m) => m[1]);
  const urls = await signPaths(paths);
  const hydrated = html.replace(/data-storage-path=["']([^"']+)["']/g, (full, path) => {
    const url = urls.get(path);
    return url ? `src="${url}" data-storage-path="${path}"` : full;
  });
  return cleanHtml(hydrated);
}

const NEWS_COLS =
  "id, slug, title, excerpt, body, body_html, view_count, category, tags, seo_keywords, author, is_featured, published, published_at, cover_path, cover_fit, cover_position, meta_title, meta_description, canonical_url, social_image_path, seo_author, article_section, schema_publisher";
const pathSchema = z
  .string()
  .max(300)
  .regex(/^(splash|news|social|about)\/[A-Za-z0-9._\-/]+$/)
  .nullable()
  .optional()
  .transform((v) => v || null);
const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => v || null);

export const getSplashSlides = createServerFn({ method: "GET" }).handler(
  async (): Promise<SplashSlide[]> => {
    const { data } = await (publicClient() as any)
      .from("splash_slides")
      .select("*")
      .eq("is_active", true)
      .order("sort")
      .limit(8);
    const rows = data ?? [];
    const urls = await signPaths(rows.flatMap((r: any) => [r.image_path, r.video_path]));
    return rows.map((r: any) => ({
      ...r,
      image_url: r.image_path ? (urls.get(r.image_path) ?? null) : null,
      video_url: r.video_path ? (urls.get(r.video_path) ?? null) : null,
    }));
  },
);

async function hydrateNews(rows: any[]): Promise<NewsItem[]> {
  const postIds = rows.map((r) => r.id).filter(Boolean);
  const { data: mediaRows } = postIds.length
    ? await (publicClient() as any)
        .from("news_post_media")
        .select("id,post_id,sort,kind,storage_path,external_url,alt_text,caption,mime_type")
        .in("post_id", postIds)
        .order("sort")
        .order("created_at")
    : { data: [] };
  const media = (mediaRows ?? []) as any[];
  const urls = await signPaths([
    ...rows.flatMap((r) => [r.cover_path, r.social_image_path]),
    ...media.map((r) => r.storage_path),
  ]);
  const byPost = new Map<string, NewsMedia[]>();
  for (const r of media) {
    const item = {
      ...r,
      media_url: r.storage_path ? (urls.get(r.storage_path) ?? null) : r.external_url,
    } as NewsMedia;
    byPost.set(r.post_id, [...(byPost.get(r.post_id) ?? []), item]);
  }
  return Promise.all(
    rows.map(async (r) => ({
      ...r,
      body_html: await hydrateHtml(r.body_html),
      cover_url: r.cover_path ? (urls.get(r.cover_path) ?? null) : null,
      social_image_url: r.social_image_path ? (urls.get(r.social_image_path) ?? null) : null,
      cover_fit: r.cover_fit === "cover" ? "cover" : "contain",
      cover_position: r.cover_position || "center",
      gallery: byPost.get(r.id) ?? [],
    })),
  );
}

export const getNews = createServerFn({ method: "GET" }).handler(async (): Promise<NewsItem[]> => {
  const { data, error } = await (publicClient() as any)
    .from("news_posts")
    .select(NEWS_COLS)
    .eq("published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return hydrateNews(data ?? []);
});

export const getNewsArticle = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug).slice(0, 200) }))
  .handler(async ({ data }): Promise<NewsItem | null> => {
    const { data: r } = await (publicClient() as any)
      .from("news_posts")
      .select(NEWS_COLS)
      .eq("slug", data.slug)
      .eq("published", true)
      .maybeSingle();
    if (!r) return null;
    return (await hydrateNews([r]))[0] ?? null;
  });

export const recordNewsArticleView = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ slug: z.string().trim().min(1).max(200) }).parse(input))
  .handler(async ({ data }): Promise<number | null> => {
    const { data: count, error } = await (publicClient() as any).rpc("increment_news_post_views", {
      p_slug: data.slug,
    });
    if (error) throw new Error("Could not record article view");
    const value = count == null ? null : Number(count);
    return value !== null && Number.isSafeInteger(value) && value >= 0 ? value : null;
  });

async function requireAdmin(ctx: {
  supabase: {
    rpc: (f: "is_admin", a: { _user_id: string }) => PromiseLike<{ data: boolean | null }>;
  };
  userId: string;
}) {
  const { data } = await ctx.supabase.rpc("is_admin", { _user_id: ctx.userId });
  if (!data) throw httpError(403, "Admin access required");
}

export const getNewsAdminArticle = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<NewsItem | null> => {
    await requireAdmin(context);
    const { data: row, error } = await (context.supabase as any)
      .from("news_posts")
      .select(NEWS_COLS)
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error("Could not load article");
    if (!row) return null;
    return (await hydrateNews([row]))[0] ?? null;
  });

export const listNewsAdminPage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offset: z.number().int().min(0).max(100000) }).parse(d))
  .handler(async ({ data, context }): Promise<{ news: NewsAdminSummary[]; hasMore: boolean }> => {
    await requireAdmin(context);
    const { data: rows, error } = await (context.supabase as any)
      .from("news_posts")
      .select("id,slug,title,category,published,published_at,is_featured")
      .order("published_at", { ascending: false, nullsFirst: true })
      .range(data.offset, data.offset + 100);
    if (error) throw new Error("Could not load older articles");
    const page = (rows ?? []) as NewsAdminSummary[];
    return { news: page.slice(0, 100), hasMore: page.length > 100 };
  });

export const listContentAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const [s, n, c, f, t, g, hero] = await Promise.all([
      (context.supabase as any).from("splash_slides").select("*").order("sort").limit(100),
      (context.supabase as any)
        .from("news_posts")
        .select("id,slug,title,category,published,published_at,is_featured")
        .order("published_at", { ascending: false, nullsFirst: true })
        .limit(101),
      (context.supabase as any)
        .from("content_categories")
        .select("id,name,slug,sort,is_active")
        .order("sort")
        .limit(200),
      (context.supabase as any)
        .from("social_feeds")
        .select("id,platform,label,source_url,is_active,display_limit,sort")
        .order("sort")
        .limit(50),
      (context.supabase as any)
        .from("content_tags")
        .select("id,name,slug")
        .order("name")
        .limit(300),
      (context.supabase as any)
        .from("gallery_media")
        .select("*")
        .order("sort")
        .order("created_at", { ascending: false })
        .limit(200),
      (context.supabase as any)
        .from("site_settings")
        .select("gallery_hero_eyebrow,gallery_hero_title,gallery_hero_body,gallery_hero_cta")
        .eq("id", 1)
        .maybeSingle(),
    ]);
    if (s.error || n.error || c.error || f.error || t.error || g.error || hero.error)
      throw new Error("Could not load content manager data");
    const slides = s.data ?? [];
    const newsRows = n.data ?? [];
    const urls = await signPaths(slides.flatMap((x: any) => [x.image_path, x.video_path]));
    const { data: feedItems, error: feedItemError } = await (context.supabase as any)
      .from("social_feed_items")
      .select("id,feed_id,title,video_url,thumbnail_url,sort,is_active")
      .order("sort")
      .limit(500);
    if (feedItemError) throw new Error("Could not load social feed items");
    return {
      slides: slides.map((x: any) => ({
        ...x,
        image_url: x.image_path ? (urls.get(x.image_path) ?? null) : null,
        video_url: x.video_path ? (urls.get(x.video_path) ?? null) : null,
      })),
      news: (newsRows as NewsAdminSummary[]).slice(0, 100),
      news_has_more: newsRows.length > 100,
      categories: c.data ?? [],
      feeds: hydrateSocialFeedRows(f.data ?? [], feedItems ?? []),
      tags: t.data ?? [],
      gallery: await hydrateGallery(g.data ?? []),
      gallery_hero: {
        ...DEFAULT_GALLERY_HERO,
        eyebrow: hero.data?.gallery_hero_eyebrow || DEFAULT_GALLERY_HERO.eyebrow,
        title: hero.data?.gallery_hero_title || DEFAULT_GALLERY_HERO.title,
        body: hero.data?.gallery_hero_body || DEFAULT_GALLERY_HERO.body,
        cta: hero.data?.gallery_hero_cta || DEFAULT_GALLERY_HERO.cta,
      },
    };
  });

export const getGalleryHeroSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<GalleryHeroSettings> => {
    const { data } = await (publicClient() as any)
      .from("site_settings")
      .select("gallery_hero_eyebrow,gallery_hero_title,gallery_hero_body,gallery_hero_cta")
      .eq("id", 1)
      .maybeSingle();
    return {
      ...DEFAULT_GALLERY_HERO,
      eyebrow: data?.gallery_hero_eyebrow || DEFAULT_GALLERY_HERO.eyebrow,
      title: data?.gallery_hero_title || DEFAULT_GALLERY_HERO.title,
      body: data?.gallery_hero_body || DEFAULT_GALLERY_HERO.body,
      cta: data?.gallery_hero_cta || DEFAULT_GALLERY_HERO.cta,
    };
  },
);

export const saveGalleryHeroSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        eyebrow: z.string().trim().min(2).max(80),
        title: z.string().trim().min(2).max(160),
        body: z.string().trim().min(2).max(500),
        cta: z.string().trim().min(2).max(60),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any)
      .from("site_settings")
      .update({
        gallery_hero_eyebrow: data.eyebrow,
        gallery_hero_title: data.title,
        gallery_hero_body: data.body,
        gallery_hero_cta: data.cta,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw new Error("Could not save Media hero banner copy");
    return { ok: true };
  });

export const setGalleryHeroMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const clear = await (context.supabase as any)
      .from("gallery_media")
      .update({ is_hero: false })
      .eq("is_hero", true);
    if (clear.error) throw new Error("Could not clear the current Media hero");
    if (data.id) {
      const selected = await (context.supabase as any)
        .from("gallery_media")
        .update({ is_hero: true })
        .eq("id", data.id)
        .eq("kind", "image");
      if (selected.error) throw new Error("Could not select the Media hero image");
    }
    return { ok: true };
  });

async function hydrateGallery(rows: any[]): Promise<GalleryMedia[]> {
  const urls = await signPaths(rows.map((row) => row.storage_path));
  return rows.map((row) => ({
    ...row,
    media_url: row.storage_path ? (urls.get(row.storage_path) ?? null) : row.external_url,
  }));
}

export const getGalleryMedia = createServerFn({ method: "GET" }).handler(
  async (): Promise<GalleryMedia[]> => {
    const { data, error } = await (publicClient() as any)
      .from("gallery_media")
      .select("*")
      .eq("is_active", true)
      .order("sort")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return hydrateGallery(data ?? []);
  },
);

export const requestCmsUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        filename: z.string().trim().min(1).max(180),
        seoName: z.string().trim().max(80).optional(),
        mimeType: z.string().trim().min(3).max(120),
        size: z
          .number()
          .int()
          .positive()
          .max(150 * 1024 * 1024),
        purpose: z.enum(["news", "social", "splash", "about"]),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const valid = data.mimeType.startsWith("image/") || data.mimeType.startsWith("video/");
    if (!valid) throw new Error("Only image and video files are supported");
    if (data.mimeType.startsWith("video/") && data.size > 100 * 1024 * 1024)
      throw new Error("Videos must be under 100 MB");
    if (data.mimeType.startsWith("image/") && data.size > 20 * 1024 * 1024)
      throw new Error("Images must be under 20 MB");
    const extension =
      data.filename.match(/\.[a-z0-9]{1,8}$/i)?.[0].toLowerCase() ??
      (data.mimeType.startsWith("video/") ? ".mp4" : ".jpg");
    const base =
      (data.seoName || data.purpose)
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || data.purpose;
    // Every CMS area shares the same bucket. A deterministic filename can
    // collide with an object that is not represented in gallery_media, causing
    // signed uploads to fail or replace an earlier asset. UUID keys make every
    // upload independent and make retries safe.
    const path = `${data.purpose}/${base}-${crypto.randomUUID()}${extension}`;
    // Generate the signed upload URL with the server-only admin client. The
    // browser still performs the actual upload with the short-lived token, but
    // URL creation must not depend on the caller's storage-object RLS session;
    // this is especially important for new Supabase publishable-key projects.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("site-media")
      .createSignedUploadUrl(path);
    if (error || !signed) throw new Error("Could not prepare media upload");
    return { bucket: "site-media", path, token: signed.token };
  });

export const saveSlide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        sort: z.number().int().min(0).max(99),
        kind: z.enum(["crest", "image", "text", "image_text"]),
        media_kind: z.enum(["image", "video", "youtube", "none"]).default("image"),
        title: opt(120),
        subtitle: opt(300),
        image_path: pathSchema,
        video_path: pathSchema,
        youtube_url: opt(500),
        alt_text: opt(180),
        link_url: opt(500),
        bg_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        is_active: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { id, ...row } = data;
    const r = id
      ? await (context.supabase as any).from("splash_slides").update(row).eq("id", id)
      : await (context.supabase as any).from("splash_slides").insert(row);
    if (r.error) throw new Error("Could not save slide");
    return { ok: true };
  });

export const deleteSlide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any)
      .from("splash_slides")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error("Could not delete slide");
    return { ok: true };
  });

const safeSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

export const saveNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        title: z.string().trim().min(3).max(200),
        slug: z
          .string()
          .trim()
          .max(200)
          .regex(/^[a-z0-9-]*$/)
          .optional(),
        excerpt: opt(400),
        body: opt(20000),
        body_html: z.string().max(100000).optional(),
        category: z.string().trim().min(2).max(80),
        tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
        seo_keywords: opt(500),
        author: opt(80),
        cover_path: pathSchema,
        social_image_path: pathSchema,
        is_featured: z.boolean(),
        published: z.boolean(),
        published_at: z.string().max(40).nullable().optional(),
        meta_title: opt(80),
        meta_description: opt(180),
        canonical_url: opt(500),
        seo_author: opt(80),
        article_section: opt(80),
        schema_publisher: opt(80),
        cover_fit: z.enum(["contain", "cover"]).default("contain"),
        cover_position: z.string().trim().max(40).default("center"),
        media: z
          .array(
            z.discriminatedUnion("kind", [
              z.object({
                sort: z.number().int().min(0).max(99),
                kind: z.literal("image"),
                storage_path: z
                  .string()
                  .max(300)
                  .regex(/^(splash|news|social|about)\/[A-Za-z0-9._\-/]+$/),
                external_url: z.null().optional(),
                alt_text: opt(180),
                caption: opt(300),
                mime_type: opt(120),
              }),
              z.object({
                sort: z.number().int().min(0).max(99),
                kind: z.literal("video"),
                storage_path: z
                  .string()
                  .max(300)
                  .regex(/^(splash|news|social|about)\/[A-Za-z0-9._\-/]+$/),
                external_url: z.null().optional(),
                alt_text: opt(180),
                caption: opt(300),
                mime_type: opt(120),
              }),
              z.object({
                sort: z.number().int().min(0).max(99),
                kind: z.literal("youtube"),
                storage_path: z.null().optional(),
                external_url: z.string().trim().url().max(500),
                alt_text: opt(180),
                caption: opt(300),
                mime_type: opt(120),
              }),
            ]),
          )
          .max(30)
          .default([]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { id, media, ...rest } = data;
    const slug = rest.slug || `${safeSlug(rest.title)}-${Date.now().toString(36).slice(-4)}`;
    const row = {
      ...rest,
      slug,
      body_html: rest.body_html ? cleanHtml(rest.body_html) : null,
      published_at: rest.published
        ? rest.published_at || new Date().toISOString()
        : rest.published_at || null,
      meta_title: rest.meta_title || null,
      meta_description: rest.meta_description || null,
      canonical_url: rest.canonical_url || null,
      social_image_path: rest.social_image_path || null,
      seo_author: rest.seo_author || rest.author || null,
      article_section: rest.article_section || rest.category || null,
      schema_publisher: rest.schema_publisher || "Buruj Sports Academy",
    };
    if (row.is_featured)
      await (context.supabase as any)
        .from("news_posts")
        .update({ is_featured: false })
        .neq("id", id ?? "00000000-0000-0000-0000-000000000000");
    const r = id
      ? await (context.supabase as any).from("news_posts").update(row).eq("id", id)
      : await (context.supabase as any).from("news_posts").insert(row);
    if (r.error)
      throw new Error(
        r.error.code === "23505"
          ? "That web address is already used"
          : r.error.message || "Could not save article",
      );
    let postId = id;
    if (!postId) {
      const { data: created } = await (context.supabase as any)
        .from("news_posts")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      postId = created?.id;
    }
    if (postId) {
      const { error: mediaError } = await (context.supabase as any).rpc("replace_news_post_media", {
        p_post_id: postId,
        p_media: media,
      });
      if (mediaError) throw new Error("Could not save article gallery");
    }
    const normalizedTags = [...new Set((rest.tags ?? []).map((tag) => tag.trim()).filter(Boolean))];
    if (normalizedTags.length) {
      await (context.supabase as any).from("content_tags").upsert(
        normalizedTags.map((name) => ({ name, slug: safeSlug(name) })),
        { onConflict: "slug" },
      );
    }
    return { ok: true };
  });

export const deleteNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any).from("news_posts").delete().eq("id", data.id);
    if (error) throw new Error("Could not delete article");
    return { ok: true };
  });

export const saveSocialFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        platform: z.enum(["youtube", "instagram", "facebook"]),
        label: z.string().trim().min(2).max(80),
        source_url: z.string().url().max(500),
        is_active: z.boolean(),
        display_limit: z.number().int().min(1).max(24),
        sort: z.number().int().min(0).max(99),
        items: z
          .array(
            z.object({
              title: z.string().trim().min(1).max(160),
              video_url: z.string().url().max(500),
              thumbnail_url: z.string().url().max(500).nullable().optional(),
              sort: z.number().int().min(0).max(99),
              is_active: z.boolean(),
            }),
          )
          .max(24)
          .default([]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { id, items, ...row } = data;
    const r = id
      ? await (context.supabase as any).from("social_feeds").update(row).eq("id", id)
      : await (context.supabase as any).from("social_feeds").insert(row);
    if (r.error) throw new Error("Could not save feed");
    let feedId = id;
    if (!feedId) {
      const { data: created } = await (context.supabase as any)
        .from("social_feeds")
        .select("id")
        .eq("label", row.label)
        .eq("source_url", row.source_url)
        .maybeSingle();
      feedId = created?.id;
    }
    if (feedId) {
      await (context.supabase as any).from("social_feed_items").delete().eq("feed_id", feedId);
      if (items.length) {
        const result = await (context.supabase as any)
          .from("social_feed_items")
          .insert(items.map((item) => ({ ...item, feed_id: feedId })));
        if (result.error) throw new Error("Could not save social feed videos");
      }
    }
    return { ok: true };
  });

export const deleteSocialFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any)
      .from("social_feeds")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error("Could not delete social feed");
    return { ok: true };
  });

export const getSocialFeeds = createServerFn({ method: "GET" }).handler(
  async (): Promise<SocialFeed[]> => {
    const client = publicClient() as any;
    const { data } = await client
      .from("social_feeds")
      .select("id,platform,label,source_url,is_active,display_limit,sort")
      .eq("is_active", true)
      .order("sort")
      .limit(12);
    const feeds = data ?? [];
    const ids = feeds.map((feed: any) => feed.id);
    const { data: items } = ids.length
      ? await client
          .from("social_feed_items")
          .select("id,feed_id,title,video_url,thumbnail_url,sort,is_active")
          .in("feed_id", ids)
          .eq("is_active", true)
          .order("sort")
      : { data: [] };
    return hydrateSocialFeedRows(feeds, items ?? []).map((feed) => ({
      ...feed,
      items: feed.items.slice(0, feed.display_limit),
    }));
  },
);

export const saveCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ name: z.string().trim().min(2).max(80), description: opt(300) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const name = data.name.trim();
    const { error } = await (context.supabase as any)
      .from("content_categories")
      .insert({ name, slug: safeSlug(name), description: data.description, is_active: true });
    if (error)
      throw new Error(
        error.code === "23505" ? "That category already exists" : "Could not create category",
      );
    return { ok: true };
  });

export const saveTag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ name: z.string().trim().min(1).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const name = data.name.trim();
    const { error } = await (context.supabase as any)
      .from("content_tags")
      .insert({ name, slug: safeSlug(name) });
    if (error)
      throw new Error(error.code === "23505" ? "That tag already exists" : "Could not create tag");
    return { ok: true };
  });

export const saveGalleryMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        title: z.string().trim().min(2).max(160),
        caption: opt(500),
        category: z.string().trim().min(2).max(80),
        kind: z.enum(["image", "video", "youtube"]),
        storage_path: pathSchema,
        external_url: z.string().url().max(500).nullable().optional(),
        mime_type: opt(120),
        sort: z.number().int().min(0).max(999),
        is_active: z.boolean(),
        is_hero: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.kind === "youtube" && (!data.external_url || data.storage_path))
      throw new Error("YouTube media needs a YouTube URL only");
    if (data.kind !== "youtube" && (!data.storage_path || data.external_url))
      throw new Error("Local image and video media needs an uploaded file only");
    const { id, ...row } = data;
    const result = id
      ? await (context.supabase as any)
          .from("gallery_media")
          .update(row)
          .eq("id", id)
          .select("id")
          .maybeSingle()
      : await (context.supabase as any).from("gallery_media").insert(row).select("id").single();
    if (result.error) throw new Error(result.error.message || "Could not save gallery media");
    return { ok: true, id: result.data?.id ?? id ?? null };
  });

export const deleteGalleryMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (context.supabase as any)
      .from("gallery_media")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error("Could not delete gallery media");
    return { ok: true };
  });
