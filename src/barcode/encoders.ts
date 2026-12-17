import {
  azteccode,
  code128,
  code39,
  code93,
  datamatrix,
  drawingSVG,
  ean13,
  ean8,
  interleaved2of5,
  pdf417,
  qrcode,
  rationalizedCodabar,
  upca,
  upce,
} from 'bwip-js/browser';
import type { BwipBcid } from './formats';

export type EncodeOptions = Omit<Parameters<typeof ean13>[0], 'bcid'>;

type Encoder = (options: EncodeOptions) => string;

function svgEncoder(encode: typeof ean13): Encoder {
  return (options) => encode({ ...options, bcid: '' }, drawingSVG());
}

const ENCODERS: Record<BwipBcid, Encoder> = {
  ean13: svgEncoder(ean13),
  ean8: svgEncoder(ean8),
  upca: svgEncoder(upca),
  upce: svgEncoder(upce),
  code128: svgEncoder(code128),
  code39: svgEncoder(code39),
  code93: svgEncoder(code93),
  rationalizedCodabar: svgEncoder(rationalizedCodabar),
  interleaved2of5: svgEncoder(interleaved2of5),
  qrcode: svgEncoder(qrcode),
  pdf417: svgEncoder(pdf417),
  azteccode: svgEncoder(azteccode),
  datamatrix: svgEncoder(datamatrix),
};

export function encodeSvg(bcid: BwipBcid, options: EncodeOptions): string {
  return ENCODERS[bcid](options);
}
