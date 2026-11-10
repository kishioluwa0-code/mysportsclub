import assert from "node:assert/strict";
import test from "node:test";
import { socialImageMimeType, stablePublicSocialImageUrl } from "./social-image-url";

const SUPABASE_URL = "https://academy.supabase.co";

test("converts published site-media signed URLs into stable public URLs", () => {
  const signed =
    "https://academy.supabase.co/storage/v1/object/sign/site-media/news/story.png?token=expiring-token";
  assert.equal(
    stablePublicSocialImageUrl(signed, SUPABASE_URL),
    "https://academy.supabase.co/storage/v1/object/public/site-media/news/story.png",
  );
});

test("does not rewrite other buckets or other origins", () => {
  const privateMedia =
    "https://academy.supabase.co/storage/v1/object/sign/player-documents/profile.png?token=private";
  const external = "https://images.example.com/news/story.jpg?size=large";
  assert.equal(stablePublicSocialImageUrl(privateMedia, SUPABASE_URL), privateMedia);
  assert.equal(stablePublicSocialImageUrl(external, SUPABASE_URL), external);
});

test("keeps an already-public site-media URL stable", () => {
  const publicUrl =
    "https://academy.supabase.co/storage/v1/object/public/site-media/news/story.png";
  assert.equal(stablePublicSocialImageUrl(publicUrl, SUPABASE_URL), publicUrl);
});

test("detects the image MIME type from the URL extension", () => {
  assert.equal(socialImageMimeType("https://example.com/photo.PNG?token=abc"), "image/png");
  assert.equal(socialImageMimeType("https://example.com/photo.jpeg"), "image/jpeg");
  assert.equal(socialImageMimeType("https://example.com/photo.webp"), "image/webp");
  assert.equal(socialImageMimeType("https://example.com/photo.svg"), null);
  assert.equal(socialImageMimeType(null), null);
});

test("keeps HTTP thumbnails usable while normalizing the configured Supabase origin", () => {
  assert.equal(
    stablePublicSocialImageUrl(
      "http://academy.supabase.co/storage/v1/object/sign/site-media/news/story.png?token=expiring-token",
      SUPABASE_URL,
    ),
    "https://academy.supabase.co/storage/v1/object/public/site-media/news/story.png",
  );
});

test("rejects invalid and unsupported image URLs", () => {
  assert.equal(stablePublicSocialImageUrl("not a URL", SUPABASE_URL), null);
  assert.equal(
    stablePublicSocialImageUrl("ftp://academy.supabase.co/image.png", SUPABASE_URL),
    null,
  );
});
