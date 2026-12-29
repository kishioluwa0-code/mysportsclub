import { createClient } from "@supabase/supabase-js";
import type { Database } from "../integrations/supabase/types";

export type SocialCropPosition = "centre" | "north" | "south" | "east" | "west";

function createPublicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Public Supabase configuration is missing");

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers)
          new Headers(init.headers).forEach((value, name) => headers.set(name, value));
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function cropPosition(value: string | null | undefined): SocialCropPosition {
  const normalized = (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized === "center top" || normalized === "top") return "north";
  if (normalized === "center bottom" || normalized === "bottom") return "south";
  if (normalized === "left center" || normalized === "left") return "west";
  if (normalized === "right center" || normalized === "right") return "east";
  return "centre";
}

function publicMediaUrl(path: string | null | undefined): string | null {
  if (!path || !/^(news|social)\/[A-Za-z0-9._\-/]+$/.test(path)) return null;
  const segments = path.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) return null;

  const base = process.env["SUPABASE_URL"];
  if (!base) throw new Error("SUPABASE_URL is missing");
  const origin = new URL(base);
  if (
    origin.protocol !== "https:" &&
    !(origin.protocol === "http:" && origin.hostname === "localhost")
  )
    throw new Error("Supabase storage must use HTTPS");
  const objectPath = segments.map(encodeURIComponent).join("/");
  return `${origin.origin}/storage/v1/object/public/site-media/${objectPath}`;
}

/** Look up only published content, preferring explicit share artwork over the cover. */
export async function getNewsSocialPreviewSource(slug: string): Promise<{
  imageUrl: string;
  position: SocialCropPosition;
} | null> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("news_posts")
    .select("cover_path,social_image_path,cover_position")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new Error(`Could not load article share image: ${error.message}`);
  if (!data) return null;

  const useSocialImage = Boolean(data.social_image_path);
  const imageUrl = publicMediaUrl(data.social_image_path || data.cover_path);
  if (!imageUrl) return null;

  return {
    imageUrl,
    position: useSocialImage ? "centre" : cropPosition(data.cover_position),
  };
}
