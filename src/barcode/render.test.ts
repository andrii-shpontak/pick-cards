import { describe, expect, it } from 'vitest';
import { renderBarcode } from './render';
import type { BarcodeFormat } from '../model/types';

const SAMPLES: [BarcodeFormat, string][] = [
  ['ean13', '4006381333931'],
  ['ean8', '96385074'],
  ['upca', '036000291452'],
  ['upce', '04252614'],
  ['code128', '2000481248217'],
  ['code39', 'ABC-123'],
  ['code93', 'ABC123'],
  ['codabar', 'A1234B'],
  ['itf', '12345678'],
  ['qrcode', 'https://example.org'],
  ['pdf417', 'hello world'],
  ['aztec', 'hello world'],
  ['datamatrix', 'hello world'],
];

describe('renderBarcode', () => {
  it.each(SAMPLES)('renders %s', async (format, value) => {
    const result = await renderBarcode(value, format);
    expect(result.svg).toContain('<svg');
    expect(result.width).toBeGreaterThan(0);
    expect(result.dataUrl.startsWith('data:image/svg+xml')).toBe(true);
  });

  it.each<[BarcodeFormat, string]>([
    ['qrcode', 'https://example.org'],
    ['qrcode', `https://example.org/#/import?d=${'aB3_'.repeat(45)}`],
    ['aztec', 'hello world'],
    ['datamatrix', 'hello world'],
  ])('draws %s of %s as a square', async (format, value) => {
    const { width, height } = await renderBarcode(value, format);
    expect(height).toBe(width);
  });

  it('falls back to Code 128 for an EAN with a wrong check digit', async () => {
    const fallback = await renderBarcode('4006381333932', 'ean13');
    const code128 = await renderBarcode('4006381333932', 'code128');
    expect(fallback.svg).toBe(code128.svg);
  });

  it('rejects a value the format cannot encode', async () => {
    await expect(renderBarcode('ABC', 'itf')).rejects.toThrow();
  });
});
