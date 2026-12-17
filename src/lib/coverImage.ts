import {
  COVER_MAX_SIDE,
  ORIGINAL_MAX_SIDE,
  cropRect,
  downscaledSize,
  outputSize,
  rotatedSize,
  type CropTransform,
  type Size,
} from './cropGeometry';

export type Drawable = HTMLCanvasElement;

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

export async function decodeDownscaled(source: Blob): Promise<Drawable> {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  try {
    const size = downscaledSize({ width: bitmap.width, height: bitmap.height }, ORIGINAL_MAX_SIDE);
    const canvas = createCanvas(size.width, size.height);
    context2d(canvas).drawImage(bitmap, 0, 0, size.width, size.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

export function rotateQuarterTurns(source: Drawable, quarterTurns: number): Drawable {
  const turns = ((quarterTurns % 4) + 4) % 4;
  if (turns === 0) return source;
  const size: Size = rotatedSize({ width: source.width, height: source.height }, turns);
  const canvas = createCanvas(size.width, size.height);
  const ctx = context2d(canvas);
  ctx.translate(size.width / 2, size.height / 2);
  ctx.rotate((turns * Math.PI) / 2);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function encodeCanvas(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webp = await toBlob(canvas, 'image/webp', quality);
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await toBlob(canvas, 'image/jpeg', quality);
  if (!jpeg) throw new Error('Image encoding failed');
  return jpeg;
}

export async function renderCrop(
  rotated: Drawable,
  transform: CropTransform,
  frame: Size,
): Promise<Blob> {
  const rect = cropRect(transform, frame);
  const size = outputSize(rect.width, COVER_MAX_SIDE);
  const canvas = createCanvas(size.width, size.height);
  context2d(canvas).drawImage(
    rotated,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    0,
    0,
    size.width,
    size.height,
  );
  return encodeCanvas(canvas, 0.8);
}
