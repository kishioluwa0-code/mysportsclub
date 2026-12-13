const MIN_WIDTH = 600;
const MIN_HEIGHT = 315;
const MIN_ASPECT_RATIO = 1.6;
const MAX_ASPECT_RATIO = 2.2;

/** Accept landscape artwork suitable for social cards while rejecting square/portrait covers. */
export function isLandscapeSocialImage(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }

  const aspectRatio = width / height;
  return (
    width >= MIN_WIDTH &&
    height >= MIN_HEIGHT &&
    aspectRatio >= MIN_ASPECT_RATIO &&
    aspectRatio <= MAX_ASPECT_RATIO
  );
}
