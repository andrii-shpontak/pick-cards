import { uk } from '../i18n/uk';

export type PersistResult = 'granted' | 'denied' | 'unsupported';

export function isPersistSupported(): boolean {
  return typeof navigator.storage?.persist === 'function';
}

export async function readPersisted(): Promise<boolean | null> {
  if (typeof navigator.storage?.persisted !== 'function') return null;
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

export async function requestPersist(): Promise<PersistResult> {
  if (!isPersistSupported()) return 'unsupported';
  try {
    return (await navigator.storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function readUsage(): Promise<number | null> {
  if (typeof navigator.storage?.estimate !== 'function') return null;
  try {
    return (await navigator.storage.estimate()).usage ?? null;
  } catch {
    return null;
  }
}

const KB = 1024;

export function formatBytes(bytes: number): string {
  if (bytes < KB) return `${Math.round(bytes)} ${uk.units.byte}`;
  if (bytes < KB * KB) return `${Math.round(bytes / KB)} ${uk.units.kilobyte}`;
  return `${(bytes / (KB * KB)).toFixed(1).replace('.', ',')} ${uk.units.megabyte}`;
}
