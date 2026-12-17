import type { BarcodeFormat, CoverImage } from '../model/types';

export interface ScanDraft {
  number: string;
  format: BarcodeFormat;
}

export interface FormValues {
  name: string;
  number: string;
  displayNumber: string;
  color: string;
  note: string;
  favorite: boolean;
  format: BarcodeFormat | null;
}

export interface FormSnapshot {
  values: FormValues;
  cover: CoverImage | null;
}

let draft: ScanDraft | null = null;
let snapshot: FormSnapshot | null = null;

export function setScanDraft(value: ScanDraft): void {
  draft = value;
}

export function takeScanDraft(): ScanDraft | null {
  const taken = draft;
  draft = null;
  return taken;
}

export function stashFormSnapshot(value: FormSnapshot): void {
  snapshot = value;
}

export function takeFormSnapshot(): FormSnapshot | null {
  const taken = snapshot;
  snapshot = null;
  return taken;
}

export function clearFormSnapshot(): void {
  snapshot = null;
}
