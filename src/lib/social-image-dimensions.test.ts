import assert from "node:assert/strict";
import test from "node:test";
import { isLandscapeSocialImage } from "./social-image-dimensions";

test("accepts social-card landscape dimensions", () => {
  assert.equal(isLandscapeSocialImage(1200, 630), true);
  assert.equal(isLandscapeSocialImage(1600, 761), true);
});

test("rejects portrait, square, and undersized artwork", () => {
  assert.equal(isLandscapeSocialImage(1414, 2000), false);
  assert.equal(isLandscapeSocialImage(720, 720), false);
  assert.equal(isLandscapeSocialImage(500, 260), false);
});

test("rejects invalid image dimensions", () => {
  assert.equal(isLandscapeSocialImage(0, 630), false);
  assert.equal(isLandscapeSocialImage(1200, 0), false);
  assert.equal(isLandscapeSocialImage(Number.NaN, 630), false);
  assert.equal(isLandscapeSocialImage(1200, Number.POSITIVE_INFINITY), false);
});
