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
