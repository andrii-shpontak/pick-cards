import { describe, expect, it } from 'vitest';
import { FORMAT_ORDER } from '../formats';
import { fromDetectorFormat, SCAN_FORMATS, toDetectorFormat } from './formatMap';

describe('formatMap', () => {
  it('round-trips every scannable format', () => {
    for (const format of FORMAT_ORDER) {
      const name = toDetectorFormat(format);
      if (format === 'none') {
        expect(name).toBeNull();
      } else {
        expect(name).not.toBeNull();
        expect(fromDetectorFormat(name ?? '')).toBe(format);
      }
    }
  });

  it('maps the detector names from the contract', () => {
    expect(fromDetectorFormat('ean_13')).toBe('ean13');
    expect(fromDetectorFormat('upc_a')).toBe('upca');
    expect(fromDetectorFormat('qr_code')).toBe('qrcode');
    expect(fromDetectorFormat('data_matrix')).toBe('datamatrix');
  });

  it('ignores formats the app cannot render', () => {
    expect(fromDetectorFormat('maxi_code')).toBeNull();
    expect(fromDetectorFormat('unknown')).toBeNull();
  });

  it('lists 13 formats to scan', () => {
    expect(SCAN_FORMATS).toHaveLength(13);
  });
});
