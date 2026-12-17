import { describe, expect, it } from 'vitest';
import { contrastRatio, parseHex, readableTextColor, relativeLuminance } from './color';

describe('parseHex', () => {
  it('parses 6 and 3 digit forms with or without hash', () => {
    expect(parseHex('#FF6B35')).toEqual({ r: 255, g: 107, b: 53 });
    expect(parseHex('fff')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('rejects invalid input', () => {
    expect(parseHex('#12')).toBeNull();
    expect(parseHex('zzzzzz')).toBeNull();
  });
});

describe('contrast', () => {
  it('computes luminance extremes', () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5);
  });

  it('gives 21 for black on white', () => {
    expect(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })).toBeCloseTo(21, 5);
  });
});

describe('readableTextColor', () => {
  it('uses white on dark and black on light backgrounds', () => {
    expect(readableTextColor('#264653')).toBe('#ffffff');
    expect(readableTextColor('#FFD60A')).toBe('#000000');
    expect(readableTextColor('#000000')).toBe('#ffffff');
    expect(readableTextColor('#ffffff')).toBe('#000000');
  });

  it('falls back to black for invalid input', () => {
    expect(readableTextColor('nope')).toBe('#000000');
  });
});
