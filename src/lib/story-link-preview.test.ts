import assert from "node:assert/strict";
import test from "node:test";
import { storyLinkPreviews } from "./story-link-preview";

test("extracts a YouTube preview from a story anchor", () => {
  const [preview] = storyLinkPreviews(
    '<p>Watch the <a href="https://youtu.be/dQw4w9WgXcQ">match highlights</a>.</p>',
  );
  assert.equal(preview?.provider, "youtube");
  assert.equal(preview?.title, "match highlights");
  assert.equal(preview?.embedUrl, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
});

test("recognizes Instagram, TikTok and X post links", () => {
  const previews = storyLinkPreviews(
    '<a href="https://www.instagram.com/reel/CxAbC123/">Instagram reel</a>' +
      '<a href="https://www.tiktok.com/@academy/video/1234567890123456789">TikTok clip</a>' +
      '<a href="https://x.com/club/status/123456789">X post</a>',
  );
  assert.deepEqual(
    previews.map((preview) => preview.provider),
    ["instagram", "tiktok", "x"],
  );
  assert.ok(previews.every((preview) => preview.embedUrl?.startsWith("https://")));
});

test("deduplicates links, adds a generic safe link card, and ignores unsafe protocols", () => {
  const previews = storyLinkPreviews(
    '<a href="https://example.com/story?x=1&amp;y=2">Read article</a>' +
      '<a href="https://example.com/story?x=1&amp;y=2">Duplicate</a>' +
      '<a href="javascript:alert(1)">unsafe</a>' +
      '<a href="http://example.com/insecure">insecure</a>',
  );
  assert.equal(previews.length, 1);
  assert.equal(previews[0]?.provider, "link");
  assert.equal(previews[0]?.title, "Read article");
  assert.equal(previews[0]?.url, "https://example.com/story?x=1&y=2");
});
