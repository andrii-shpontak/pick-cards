import type { BarcodeFormat as DetectorFormat } from 'barcode-detector/ponyfill';
import type { BarcodeFormat } from '../../model/types';

type ScannableFormat = Exclude<BarcodeFormat, 'none'>;

const DETECTOR_BY_FORMAT: Record<ScannableFormat, DetectorFormat> = {
  ean13: 'ean_13',
  ean8: 'ean_8',
  upca: 'upc_a',
  upce: 'upc_e',
  code128: 'code_128',
  code39: 'code_39',
  code93: 'code_93',
  codabar: 'codabar',
  itf: 'itf',
  qrcode: 'qr_code',
  pdf417: 'pdf417',
  aztec: 'aztec',
  datamatrix: 'data_matrix',
};

export const SCAN_FORMATS: readonly DetectorFormat[] = Object.values(DETECTOR_BY_FORMAT);

const FORMAT_BY_DETECTOR = new Map<string, BarcodeFormat>(
  Object.entries(DETECTOR_BY_FORMAT).map(([format, name]) => [name, format as ScannableFormat]),
);

export function fromDetectorFormat(name: string): BarcodeFormat | null {
  return FORMAT_BY_DETECTOR.get(name) ?? null;
}

export function toDetectorFormat(format: BarcodeFormat): DetectorFormat | null {
  return format === 'none' ? null : DETECTOR_BY_FORMAT[format];
}
