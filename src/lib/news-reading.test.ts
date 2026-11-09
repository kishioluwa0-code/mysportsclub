import assert from "node:assert/strict";
import test from "node:test";
import { readingMinutes } from "./news-reading";

const words = (count: number) => Array.from({ length: count }, () => "academy").join(" ");

test("estimates reading time from plain text and rounds up by minute", () => {
  assert.equal(readingMinutes(words(220)), 1);
  assert.equal(readingMinutes(words(221)), 2);
  assert.equal(readingMinutes(words(441)), 3);
});

test("counts rich-text content rather than treating markup as article words", () => {
  const html = `<h2>${words(220)}</h2><p>${words(1)}</p><script>${words(900)}</script>`;
  assert.equal(readingMinutes("short fallback", html), 2);
});

test("falls back to plain text when rich text is empty or has no words", () => {
  assert.equal(readingMinutes(words(221), "<p><br /></p>"), 2);
  assert.equal(readingMinutes("", ""), 1);
});
