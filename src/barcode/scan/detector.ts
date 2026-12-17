import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import type { BarcodeFormat } from '../../model/types';
import { fromDetectorFormat, SCAN_FORMATS } from './formatMap';

export interface ScanResult {
  number: string;
  format: BarcodeFormat;
}

interface RawDetection {
  rawValue: string;
  format: string;
}

export interface Detector {
  detect(source: ImageBitmapSource): Promise<readonly RawDetection[]>;
}

interface NativeDetectorConstructor {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<readonly string[]>;
}

function nativeConstructorOf(target: object): NativeDetectorConstructor | null {
  if (!('BarcodeDetector' in target)) return null;
  const candidate = target.BarcodeDetector;
  return typeof candidate === 'function' ? (candidate as NativeDetectorConstructor) : null;
}

async function createNative(): Promise<Detector | null> {
  const Native = nativeConstructorOf(window);
  if (!Native) return null;
  try {
    const supported = await Native.getSupportedFormats();
    if (!SCAN_FORMATS.every((name) => supported.includes(name))) return null;
    return new Native({ formats: [...SCAN_FORMATS] });
  } catch {
    return null;
  }
}

async function createPonyfill(): Promise<Detector> {
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
  // The library defaults to a jsDelivr URL; serving the wasm from our own origin keeps the app offline-only.
  prepareZXingModule({
    overrides: {
      locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
    },
  });
  return new BarcodeDetector({ formats: [...SCAN_FORMATS] });
}

let pending: Promise<Detector> | null = null;

export function getDetector(): Promise<Detector> {
  pending ??= createNative().then((native) => native ?? createPonyfill());
  return pending;
}

export function firstResult(detections: readonly RawDetection[]): ScanResult | null {
  for (const detection of detections) {
    const format = fromDetectorFormat(detection.format);
    if (format && detection.rawValue !== '') return { number: detection.rawValue, format };
  }
  return null;
}

export async function detectFromImage(file: Blob): Promise<ScanResult | null> {
  const [detector, bitmap] = await Promise.all([getDetector(), createImageBitmap(file)]);
  try {
    return firstResult(await detector.detect(bitmap));
  } finally {
    bitmap.close();
  }
}
