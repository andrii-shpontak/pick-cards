export const CARD_ASPECT = 85.6 / 54;
export const MAX_ZOOM = 4;
export const COVER_MAX_SIDE = 800;
export const ORIGINAL_MAX_SIDE = 1600;

export interface Size {
  width: number;
  height: number;
}

export interface CropTransform {
  scale: number;
  cx: number;
  cy: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function rotatedSize(size: Size, quarterTurns: number): Size {
  return Math.abs(quarterTurns) % 2 === 1
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

export function fitFrame(stage: Size, margin: number): Size {
  const maxWidth = Math.max(1, stage.width - margin * 2);
  const maxHeight = Math.max(1, stage.height - margin * 2);
  const width = Math.min(maxWidth, maxHeight * CARD_ASPECT);
  return { width, height: width / CARD_ASPECT };
}

export function minScale(image: Size, frame: Size): number {
  return Math.max(frame.width / image.width, frame.height / image.height);
}

export function clampTransform(t: CropTransform, image: Size, frame: Size): CropTransform {
  const min = minScale(image, frame);
  const scale = Math.min(min * MAX_ZOOM, Math.max(min, t.scale));
  const halfWidth = frame.width / (2 * scale);
  const halfHeight = frame.height / (2 * scale);
  return {
    scale,
    cx: Math.min(image.width - halfWidth, Math.max(halfWidth, t.cx)),
    cy: Math.min(image.height - halfHeight, Math.max(halfHeight, t.cy)),
  };
}

export function initialTransform(image: Size, frame: Size): CropTransform {
  return clampTransform(
    { scale: minScale(image, frame), cx: image.width / 2, cy: image.height / 2 },
    image,
    frame,
  );
}

export function panBy(
  t: CropTransform,
  dx: number,
  dy: number,
  image: Size,
  frame: Size,
): CropTransform {
  return clampTransform({ ...t, cx: t.cx - dx / t.scale, cy: t.cy - dy / t.scale }, image, frame);
}

// Anchor is a point in screen pixels relative to the frame centre; it stays fixed over the same image point.
export function zoomAt(
  t: CropTransform,
  nextScale: number,
  anchorX: number,
  anchorY: number,
  image: Size,
  frame: Size,
): CropTransform {
  const min = minScale(image, frame);
  const scale = Math.min(min * MAX_ZOOM, Math.max(min, nextScale));
  const pointX = t.cx + anchorX / t.scale;
  const pointY = t.cy + anchorY / t.scale;
  return clampTransform(
    { scale, cx: pointX - anchorX / scale, cy: pointY - anchorY / scale },
    image,
    frame,
  );
}

export function cropRect(t: CropTransform, frame: Size): Rect {
  const width = frame.width / t.scale;
  const height = frame.height / t.scale;
  return { x: t.cx - width / 2, y: t.cy - height / 2, width, height };
}

export function outputSize(sourceWidth: number, maxSide: number = COVER_MAX_SIDE): Size {
  const width = Math.max(1, Math.round(Math.min(maxSide, sourceWidth)));
  return { width, height: Math.max(1, Math.round(width / CARD_ASPECT)) };
}

export function downscaledSize(size: Size, maxSide: number): Size {
  const longest = Math.max(size.width, size.height);
  if (longest <= maxSide) return { ...size };
  const ratio = maxSide / longest;
  return {
    width: Math.max(1, Math.round(size.width * ratio)),
    height: Math.max(1, Math.round(size.height * ratio)),
  };
}
