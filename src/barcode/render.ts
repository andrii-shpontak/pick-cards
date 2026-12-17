import type { BarcodeFormat } from '../model/types';
import { checksumStatus, isLinear, isSquare, toBcid } from './formats';

export interface RenderedBarcode {
  svg: string;
  width: number;
  height: number;
  dataUrl: string;
}

// bwip-js padding is in drawing units, per side: 1 unit = 1 linear module (2 units wide) and
// 1/2 module for QR (4 units wide). Linear codes need a >= 10 module quiet zone, QR 4 modules.
const LINEAR_PADDING = 10;
const MATRIX_PADDING = 8;

const cache = new Map<string, Promise<RenderedBarcode>>();

export function renderBarcode(value: string, requested: BarcodeFormat): Promise<RenderedBarcode> {
  // EAN/UPC encoders refuse a wrong check digit; Code 128 still carries the same digits to the till.
  const format = checksumStatus(value, requested) === 'bad' ? 'code128' : requested;
  const key = `${format}:${value}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = draw(value, format);
    cache.set(key, pending);
    pending.catch(() => cache.delete(key));
  }
  return pending;
}

async function draw(value: string, format: BarcodeFormat): Promise<RenderedBarcode> {
  const bcid = toBcid(format);
  if (!bcid) throw new Error('Format has no barcode');
  const { encodeSvg } = await import('./encoders');
  const drawn = encodeSvg(bcid, {
    text: value,
    scale: 2,
    // An explicit height overrides the square modules of QR, Aztec and Data Matrix.
    ...(isSquare(format) ? {} : { height: 22 }),
    padding: isLinear(format) ? LINEAR_PADDING : MATRIX_PADDING,
    includetext: false,
    barcolor: '000000',
    backgroundcolor: 'ffffff',
  });
  // Lets the cashier view stretch 1D bars to the full screen height.
  const svg = isLinear(format) ? drawn.replace('<svg ', '<svg preserveAspectRatio="none" ') : drawn;
  const size = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  return {
    svg,
    width: Number(size?.[1] ?? 1),
    height: Number(size?.[2] ?? 1),
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  };
}
