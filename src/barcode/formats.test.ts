import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { uk } from '../i18n/uk';
import {
  formatOptions,
  checksumStatus,
  guessFormat,
  isLinear,
  normalizeNumber,
  toBcid,
} from './formats';

describe('checksumStatus', () => {
  it('accepts valid EAN-13', () => {
    expect(checksumStatus('4006381333931', 'ean13')).toBe('ok');
    expect(checksumStatus('5901234123457', 'ean13')).toBe('ok');
    expect(checksumStatus('4 006381 333931', 'ean13')).toBe('ok');
  });

  it('rejects EAN-13 with a wrong check digit, length or characters', () => {
    expect(checksumStatus('4006381333932', 'ean13')).toBe('bad');
    expect(checksumStatus('400638133393', 'ean13')).toBe('bad');
    expect(checksumStatus('40063813339A1', 'ean13')).toBe('bad');
  });

  it('validates EAN-8', () => {
    expect(checksumStatus('96385074', 'ean8')).toBe('ok');
    expect(checksumStatus('96385075', 'ean8')).toBe('bad');
  });

  it('validates UPC-A', () => {
    expect(checksumStatus('036000291452', 'upca')).toBe('ok');
    expect(checksumStatus('036000291453', 'upca')).toBe('bad');
  });

  it('validates UPC-E through expansion to UPC-A', () => {
    expect(checksumStatus('04252614', 'upce')).toBe('ok');
    expect(checksumStatus('04252615', 'upce')).toBe('bad');
    expect(checksumStatus('0425261', 'upce')).toBe('bad');
  });

  it('expands every UPC-E variant', () => {
    for (const code of [
      '01234505',
      '01234514',
      '01234523',
      '01234531',
      '01234543',
      '01234558',
      '01234596',
    ]) {
      expect(checksumStatus(code, 'upce')).toBe('ok');
    }
    expect(checksumStatus('01234506', 'upce')).toBe('bad');
  });

  it('reports n/a for unchecked formats and empty input', () => {
    expect(checksumStatus('123', 'code128')).toBe('n/a');
    expect(checksumStatus('', 'ean13')).toBe('n/a');
    expect(checksumStatus('4006381333932', 'none')).toBe('n/a');
  });
});

describe('guessFormat', () => {
  it('guesses by length and check digit', () => {
    expect(guessFormat('4006381333931')).toBe('ean13');
    expect(guessFormat('96385074')).toBe('ean8');
    expect(guessFormat('036000291452')).toBe('upca');
  });

  it('ignores spaces', () => {
    expect(guessFormat('4006 3813 33931')).toBe('ean13');
  });

  it('falls back to code128', () => {
    expect(guessFormat('4006381333932')).toBe('code128');
    expect(guessFormat('2000481248217X')).toBe('code128');
    expect(guessFormat('123')).toBe('code128');
    expect(guessFormat('')).toBe('code128');
  });
});

describe('format helpers', () => {
  it('knows linear formats', () => {
    expect(isLinear('ean13')).toBe(true);
    expect(isLinear('itf')).toBe(true);
    expect(isLinear('qrcode')).toBe(false);
    expect(isLinear('none')).toBe(false);
  });

  it('maps to bwip-js ids', () => {
    expect(toBcid('codabar')).toBe('rationalizedCodabar');
    expect(toBcid('itf')).toBe('interleaved2of5');
    expect(toBcid('aztec')).toBe('azteccode');
    expect(toBcid('none')).toBeNull();
  });

  it('lists all formats in UI order with labels', () => {
    const options = formatOptions(uk);
    expect(options).toHaveLength(14);
    expect(options[0]?.value).toBe('ean13');
    expect(options.find((o) => o.value === 'qrcode')?.label).toBe('QR-код');
    expect(options.at(-1)?.label).toBe('Без штрихкоду (тільки номер)');
    expect(formatOptions(en).find((o) => o.value === 'qrcode')?.label).toBe('QR code');
  });

  it('strips spaces only for numeric formats', () => {
    expect(normalizeNumber(' 4006 3813 33931 ', 'ean13')).toBe('4006381333931');
    expect(normalizeNumber(' AB 12 ', 'code128')).toBe('AB 12');
  });
});
