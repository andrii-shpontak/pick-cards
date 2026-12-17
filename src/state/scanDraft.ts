import type { BarcodeFormat } from '../model/types';

export interface ScanDraft {
  number: string;
  format: BarcodeFormat;
}

let draft: ScanDraft | null = null;

export function setScanDraft(value: ScanDraft): void {
  draft = value;
}

export function takeScanDraft(): ScanDraft | null {
  const taken = draft;
  draft = null;
  return taken;
}
