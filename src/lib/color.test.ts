import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  parseHex,
  pushRecentColor,
  readableTextColor,
  relativeLuminance,
} from './color';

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

describe('normalizeHex', () => {
  it('normalizes to uppercase #RRGGBB', () => {
    expect(normalizeHex('#2a9d8f')).toBe('#2A9D8F');
    expect(normalizeHex('abc')).toBe('#AABBCC');
    expect(normalizeHex(' #FFF ')).toBe('#FFFFFF');
  });

  it('rejects invalid input', () => {
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('#GGGGGG')).toBeNull();
    expect(normalizeHex('')).toBeNull();
  });
});

describe('hex <-> hsv', () => {
  it('maps black, white and grey', () => {
    expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 });
    expect(hexToHsv('#FFFFFF')).toEqual({ h: 0, s: 0, v: 1 });
    expect(hsvToHex({ h: 0, s: 0, v: 0 })).toBe('#000000');
    expect(hsvToHex({ h: 200, s: 0, v: 1 })).toBe('#FFFFFF');
  });

  it('maps pure hues', () => {
    expect(hexToHsv('#FF0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv('#00FF00')?.h).toBe(120);
    expect(hexToHsv('#0000FF')?.h).toBe(240);
    expect(hsvToHex({ h: 60, s: 1, v: 1 })).toBe('#FFFF00');
    expect(hsvToHex({ h: 180, s: 1, v: 1 })).toBe('#00FFFF');
    expect(hsvToHex({ h: 300, s: 1, v: 1 })).toBe('#FF00FF');
  });

  it('treats hue 360 as hue 0', () => {
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#FF0000');
  });

  it('clamps out of range components', () => {
    expect(hsvToHex({ h: 0, s: 2, v: 2 })).toBe('#FF0000');
    expect(hsvToHex({ h: -120, s: 1, v: 1 })).toBe('#0000FF');
  });

  it('round-trips every preset-like colour', () => {
    for (const hex of ['#E63946', '#2A9D8F', '#1D3557', '#FFD60A', '#7B2CBF', '#010203']) {
      const hsv = hexToHsv(hex);
      expect(hsv).not.toBeNull();
      if (hsv) expect(hsvToHex(hsv)).toBe(hex);
    }
  });

  it('round-trips a coarse sweep of the RGB cube', () => {
    for (let r = 0; r < 256; r += 51) {
      for (let g = 0; g < 256; g += 51) {
        for (let b = 0; b < 256; b += 51) {
          const hex = normalizeHex(
            `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`,
          );
          const hsv = hex ? hexToHsv(hex) : null;
          expect(hsv && hsvToHex(hsv)).toBe(hex);
        }
      }
    }
  });
});

describe('pushRecentColor', () => {
  it('puts the newest first without duplicates and caps at six', () => {
    let list: string[] = [];
    for (const c of ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777']) {
      list = pushRecentColor(list, c);
    }
    expect(list).toEqual(['#777777', '#666666', '#555555', '#444444', '#333333', '#222222']);
    expect(pushRecentColor(list, '#444444')[0]).toBe('#444444');
    expect(pushRecentColor(list, '#444444')).toHaveLength(6);
  });

  it('ignores invalid colours', () => {
    expect(pushRecentColor(['#111111'], 'nope')).toEqual(['#111111']);
  });
});
