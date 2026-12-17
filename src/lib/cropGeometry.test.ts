import { describe, expect, it } from 'vitest';
import {
  CARD_ASPECT,
  MAX_ZOOM,
  clampTransform,
  cropRect,
  downscaledSize,
  fitFrame,
  initialTransform,
  minScale,
  outputSize,
  panBy,
  rotatedSize,
  zoomAt,
} from './cropGeometry';

const image = { width: 2000, height: 1000 };
const frame = { width: 300, height: 300 / CARD_ASPECT };

function covers(t: ReturnType<typeof initialTransform>): boolean {
  const r = cropRect(t, frame);
  const eps = 1e-6;
  return (
    r.x >= -eps &&
    r.y >= -eps &&
    r.x + r.width <= image.width + eps &&
    r.y + r.height <= image.height + eps
  );
}

describe('rotatedSize', () => {
  it('swaps sides on odd quarter turns only', () => {
    expect(rotatedSize({ width: 4, height: 2 }, 1)).toEqual({ width: 2, height: 4 });
    expect(rotatedSize({ width: 4, height: 2 }, 2)).toEqual({ width: 4, height: 2 });
    expect(rotatedSize({ width: 4, height: 2 }, 3)).toEqual({ width: 2, height: 4 });
  });
});

describe('fitFrame', () => {
  it('keeps the card aspect and fits the stage', () => {
    const f = fitFrame({ width: 400, height: 600 }, 16);
    expect(f.width).toBe(368);
    expect(f.width / f.height).toBeCloseTo(CARD_ASPECT, 6);
    const wide = fitFrame({ width: 900, height: 200 }, 10);
    expect(wide.height).toBeCloseTo(180, 6);
  });
});

describe('transform constraints', () => {
  it('starts at the cover fit, centred', () => {
    const t = initialTransform(image, frame);
    expect(t.scale).toBeCloseTo(minScale(image, frame), 9);
    expect(t.cx).toBe(1000);
    expect(t.cy).toBe(500);
    expect(covers(t)).toBe(true);
  });

  it('never zooms below the cover fit or above the maximum', () => {
    const min = minScale(image, frame);
    expect(clampTransform({ scale: 0.001, cx: 0, cy: 0 }, image, frame).scale).toBe(min);
    expect(clampTransform({ scale: 100, cx: 0, cy: 0 }, image, frame).scale).toBeCloseTo(
      min * MAX_ZOOM,
      9,
    );
  });

  it('clamps offsets so the frame stays covered', () => {
    const t = clampTransform(
      { scale: minScale(image, frame) * 2, cx: -5000, cy: 9000 },
      image,
      frame,
    );
    expect(covers(t)).toBe(true);
    expect(cropRect(t, frame).x).toBeCloseTo(0, 6);
    expect(cropRect(t, frame).y + cropRect(t, frame).height).toBeCloseTo(image.height, 6);
  });

  it('pan moves the image with the pointer and clamps', () => {
    const start = zoomAt(
      initialTransform(image, frame),
      minScale(image, frame) * 2,
      0,
      0,
      image,
      frame,
    );
    const moved = panBy(start, 50, 0, image, frame);
    expect(moved.cx).toBeCloseTo(start.cx - 50 / start.scale, 9);
    expect(covers(panBy(start, 1e6, -1e6, image, frame))).toBe(true);
  });

  it('zoom keeps the anchored image point under the anchor', () => {
    const base = panBy(
      zoomAt(initialTransform(image, frame), minScale(image, frame) * 2, 0, 0, image, frame),
      -40,
      10,
      image,
      frame,
    );
    const anchor = { x: 60, y: -20 };
    const pointBefore = { x: base.cx + anchor.x / base.scale, y: base.cy + anchor.y / base.scale };
    const next = zoomAt(base, base.scale * 1.5, anchor.x, anchor.y, image, frame);
    expect(next.cx + anchor.x / next.scale).toBeCloseTo(pointBefore.x, 6);
    expect(next.cy + anchor.y / next.scale).toBeCloseTo(pointBefore.y, 6);
    expect(covers(next)).toBe(true);
  });

  it('zooming out re-clamps the offsets', () => {
    const zoomed = zoomAt(
      initialTransform(image, frame),
      minScale(image, frame) * 3,
      0,
      0,
      image,
      frame,
    );
    const panned = panBy(zoomed, -1e6, 0, image, frame);
    const out = zoomAt(panned, minScale(image, frame), 0, 0, image, frame);
    expect(covers(out)).toBe(true);
  });
});

describe('cropRect', () => {
  it('describes the visible area in image pixels', () => {
    const t = { scale: 0.5, cx: 1000, cy: 500 };
    const r = cropRect(t, frame);
    expect(r.width).toBeCloseTo(frame.width / 0.5, 9);
    expect(r.x + r.width / 2).toBeCloseTo(1000, 9);
  });
});

describe('output sizes', () => {
  it('caps the long side at 800 and keeps the card aspect', () => {
    const o = outputSize(3000);
    expect(o.width).toBe(800);
    expect(o.height).toBe(505);
  });

  it('does not upscale small crops', () => {
    expect(outputSize(400).width).toBe(400);
  });

  it('downscales the original to 1600 on the long side', () => {
    expect(downscaledSize({ width: 4000, height: 3000 }, 1600)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(downscaledSize({ width: 1000, height: 800 }, 1600)).toEqual({
      width: 1000,
      height: 800,
    });
  });
});
