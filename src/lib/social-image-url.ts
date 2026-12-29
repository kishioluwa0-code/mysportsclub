const PUBLIC_MEDIA_BUCKET = "/storage/v1/object/sign/site-media/";

/** Convert published site-media signed URLs into stable, token-free public URLs. */
export function stablePublicSocialImageUrl(
  rawUrl: string | null | undefined,
  supabaseUrl: string | null | undefined,
): string | null {
  if (!rawUrl?.trim()) return null;

  let image: URL;
  try {
    image = new URL(rawUrl);
  } catch {
    return null;
  }
  // The public website may temporarily be served over HTTP while its TLS
  // certificate is being repaired. Keep HTTP image URLs usable in that state.
  if (image.protocol !== "http:" && image.protocol !== "https:") return null;

  if (!supabaseUrl) return image.toString();
  try {
    const storage = new URL(supabaseUrl);
    if (image.hostname !== storage.hostname || !image.pathname.startsWith(PUBLIC_MEDIA_BUCKET))
      return image.toString();
    image.protocol = storage.protocol;
    image.pathname = image.pathname.replace(
      "/storage/v1/object/sign/site-media/",
      "/storage/v1/object/public/site-media/",
    );
    image.search = "";
    image.hash = "";
  } catch {
    return image.toString();
  }

  return image.toString();
}

/** Return an accurate Open Graph MIME type from a known image-file extension. */
export function socialImageMimeType(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  try {
    const pathname = new URL(imageUrl).pathname.toLowerCase();
    const extension = pathname.slice(pathname.lastIndexOf(".") + 1);
    if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
    if (extension === "png") return "image/png";
    if (extension === "webp") return "image/webp";
    if (extension === "gif") return "image/gif";
    if (extension === "avif") return "image/avif";
    return null;
  } catch {
    return null;
  }
}

function imageVersion(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** Build the public, versioned endpoint URL for a generated 1200×630 story thumbnail. */
export function newsSocialPreviewImageUrl(
  siteUrl: string | null | undefined,
  slug: string,
  rawSourceImageUrl: string | null | undefined,
  supabaseUrl: string | null | undefined,
): string | null {
  if (!siteUrl || !/^[a-z0-9](?:[a-z0-9-]{0,198}[a-z0-9])?$/i.test(slug)) return null;
  const source = stablePublicSocialImageUrl(rawSourceImageUrl, supabaseUrl);
  if (!source) return null;
  try {
    const sourcePath = new URL(source).pathname;
    const url = new URL(`/og/news/${encodeURIComponent(slug)}`, siteUrl);
    url.searchParams.set("v", imageVersion(sourcePath));
    return url.toString();
  } catch {
    return null;
  }
}

/** Add an asset-specific query parameter so social crawlers can fetch a fresh card after an image change. */
export function shareUrlWithPreviewVersion(
  rawShareUrl: string,
  previewImageUrl: string | null | undefined,
): string {
  if (!previewImageUrl) return rawShareUrl;
  try {
    const version = new URL(previewImageUrl).searchParams.get("v");
    if (!version) return rawShareUrl;
    const shareUrl = new URL(rawShareUrl);
    shareUrl.searchParams.set("share", version);
    return shareUrl.toString();
  } catch {
    return rawShareUrl;
  }
}
