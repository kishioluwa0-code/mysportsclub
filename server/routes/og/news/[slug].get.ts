import { defineHandler } from "nitro";
import { getRouterParam } from "nitro/h3";
import sharp from "sharp";
import { getNewsSocialPreviewSource } from "../../../../src/lib/news-social-preview.server";

const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

function plainResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

async function readLimitedImage(response: Response): Promise<Buffer> {
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_SOURCE_BYTES) throw new Error("Image exceeds the size limit");
  if (!response.body) throw new Error("Image response was empty");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_SOURCE_BYTES) {
      await reader.cancel();
      throw new Error("Image exceeds the size limit");
    }
    chunks.push(value);
  }
  return Buffer.concat(
    chunks.map((chunk) => Buffer.from(chunk)),
    size,
  );
}

export default defineHandler(async (event) => {
  const slug = getRouterParam(event, "slug") ?? "";
  if (!/^[a-z0-9](?:[a-z0-9-]{0,198}[a-z0-9])?$/i.test(slug))
    return plainResponse("Not found", 404);

  try {
    const source = await getNewsSocialPreviewSource(slug);
    if (!source) return plainResponse("Not found", 404);

    const response = await fetch(source.imageUrl, {
      signal: AbortSignal.timeout(12_000),
      redirect: "error",
    });
    if (!response.ok) throw new Error(`Image storage returned HTTP ${response.status}`);
    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]!
      .trim()
      .toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(contentType))
      throw new Error("Stored file is not a supported image");

    const input = await readLimitedImage(response);
    const output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1200, 630, { fit: "cover", position: source.position })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 86 })
      .toBuffer();

    return new Response(output, {
      headers: {
        "content-type": "image/jpeg",
        "content-length": String(output.byteLength),
        "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error(`[social preview] Failed to render image for ${slug}`, error);
    return plainResponse("Thumbnail temporarily unavailable", 502);
  }
});
