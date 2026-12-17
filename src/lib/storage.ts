import { getLanguage, getT, intlLocale } from '../i18n';

export type PersistResult = 'granted' | 'denied' | 'unsupported';

function isPersistSupported(): boolean {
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
  const { units } = getT();
  if (bytes < KB) return `${Math.round(bytes)} ${units.byte}`;
  if (bytes < KB * KB) return `${Math.round(bytes / KB)} ${units.kilobyte}`;
  const megabytes = new Intl.NumberFormat(intlLocale(getLanguage()), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / (KB * KB));
  return `${megabytes} ${units.megabyte}`;
}
