import type { Messages } from '../i18n';
import type { BarcodeFormat } from '../model/types';

export interface FormatOption {
  value: BarcodeFormat;
  label: string;
}

export const FORMAT_ORDER: readonly BarcodeFormat[] = [
  'ean13',
  'ean8',
  'upca',
  'upce',
  'code128',
  'code39',
  'code93',
  'codabar',
  'itf',
  'qrcode',
  'pdf417',
  'aztec',
  'datamatrix',
  'none',
];

export function formatOptions(messages: Messages): FormatOption[] {
  return FORMAT_ORDER.map((value) => ({ value, label: messages.formats[value] }));
}

export type BwipBcid =
  | 'ean13'
  | 'ean8'
  | 'upca'
  | 'upce'
  | 'code128'
  | 'code39'
  | 'code93'
  | 'rationalizedCodabar'
  | 'interleaved2of5'
  | 'qrcode'
  | 'pdf417'
  | 'azteccode'
  | 'datamatrix';

const BCID: Record<Exclude<BarcodeFormat, 'none'>, BwipBcid> = {
  ean13: 'ean13',
  ean8: 'ean8',
  upca: 'upca',
  upce: 'upce',
  code128: 'code128',
  code39: 'code39',
  code93: 'code93',
  codabar: 'rationalizedCodabar',
  itf: 'interleaved2of5',
  qrcode: 'qrcode',
  pdf417: 'pdf417',
  aztec: 'azteccode',
  datamatrix: 'datamatrix',
};

export function toBcid(format: BarcodeFormat): BwipBcid | null {
  return format === 'none' ? null : BCID[format];
}

const LINEAR: readonly BarcodeFormat[] = [
  'ean13',
  'ean8',
  'upca',
  'upce',
  'code128',
  'code39',
  'code93',
  'codabar',
  'itf',
];

export function isLinear(format: BarcodeFormat): boolean {
  return LINEAR.includes(format);
}

export function isSquare(format: BarcodeFormat): boolean {
  return format === 'qrcode' || format === 'aztec' || format === 'datamatrix';
}

const NUMERIC_FORMATS: readonly BarcodeFormat[] = ['ean13', 'ean8', 'upca', 'upce', 'itf'];

export function isNumericFormat(format: BarcodeFormat): boolean {
  return NUMERIC_FORMATS.includes(format);
}

export function normalizeNumber(number: string, format: BarcodeFormat): string {
  return isNumericFormat(format) ? number.replace(/\s+/g, '') : number.trim();
}

function digitsOf(value: string): number[] | null {
  return /^\d+$/.test(value) ? [...value].map(Number) : null;
}

// GS1 mod-10: weights 3,1,3,1… counted from the digit next to the check digit.
function hasValidGs1Check(digits: number[]): boolean {
  const check = digits[digits.length - 1];
  let sum = 0;
  for (let i = digits.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) {
    sum += (digits[i] ?? 0) * weight;
  }
  return (10 - (sum % 10)) % 10 === check;
}

function expandUpcE(d: number[]): number[] {
  const [ns = 0, a = 0, b = 0, c = 0, e = 0, f = 0, last = 0, check = 0] = d;
  let body: number[];
  if (last <= 2) body = [ns, a, b, last, 0, 0, 0, 0, c, e, f];
  else if (last === 3) body = [ns, a, b, c, 0, 0, 0, 0, 0, e, f];
  else if (last === 4) body = [ns, a, b, c, e, 0, 0, 0, 0, 0, f];
  else body = [ns, a, b, c, e, f, 0, 0, 0, 0, last];
  return [...body, check];
}

export type ChecksumStatus = 'ok' | 'bad' | 'n/a';

const GS1_LENGTH: Partial<Record<BarcodeFormat, number>> = { ean13: 13, ean8: 8, upca: 12 };

export function checksumStatus(number: string, format: BarcodeFormat): ChecksumStatus {
  const checked = format === 'ean13' || format === 'ean8' || format === 'upca' || format === 'upce';
  const value = number.replace(/\s+/g, '');
  if (!checked || value === '') return 'n/a';
  const digits = digitsOf(value);
  if (!digits) return 'bad';
  if (format === 'upce') {
    return digits.length === 8 && hasValidGs1Check(expandUpcE(digits)) ? 'ok' : 'bad';
  }
  return digits.length === GS1_LENGTH[format] && hasValidGs1Check(digits) ? 'ok' : 'bad';
}

export function guessFormat(number: string): BarcodeFormat {
  const value = number.replace(/\s+/g, '');
  for (const format of ['ean13', 'ean8', 'upca'] as const) {
    if (value.length === GS1_LENGTH[format] && checksumStatus(value, format) === 'ok') {
      return format;
    }
  }
  return 'code128';
}
