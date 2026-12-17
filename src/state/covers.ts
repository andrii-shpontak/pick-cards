import { useMemo, useSyncExternalStore } from 'react';
import { getCover } from '../db/covers';

interface Entry {
  url: string | null;
  refs: number;
  loading: Promise<void> | null;
}

const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();

function notify(id: string): void {
  listeners.get(id)?.forEach((listener) => listener());
}

function acquire(id: string): void {
  let entry = cache.get(id);
  if (!entry) {
    entry = { url: null, refs: 0, loading: null };
    cache.set(id, entry);
    const created = entry;
    created.loading = getCover(id)
      .then((cover) => {
        if (cover && cache.get(id) === created) created.url = URL.createObjectURL(cover.blob);
      })
      .catch((error: unknown) => {
        console.error('Failed to load cover', error);
      })
      .then(() => {
        created.loading = null;
        notify(id);
      });
  }
  entry.refs += 1;
}

function release(id: string): void {
  const entry = cache.get(id);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs > 0) return;
  cache.delete(id);
  if (entry.url) URL.revokeObjectURL(entry.url);
}

function subscribe(id: string, listener: () => void): () => void {
  let set = listeners.get(id);
  if (!set) {
    set = new Set();
    listeners.set(id, set);
  }
  set.add(listener);
  acquire(id);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(id);
    release(id);
  };
}

const NO_SUBSCRIPTION = () => () => {};

export function useCoverUrl(coverImageId: string | undefined): string | null {
  const subscribeToCover = useMemo(
    () => (coverImageId ? (listener: () => void) => subscribe(coverImageId, listener) : null),
    [coverImageId],
  );
  return useSyncExternalStore(subscribeToCover ?? NO_SUBSCRIPTION, () =>
    coverImageId ? (cache.get(coverImageId)?.url ?? null) : null,
  );
}

export function clearCoverCache(): void {
  for (const entry of cache.values()) {
    if (entry.url) URL.revokeObjectURL(entry.url);
  }
  cache.clear();
}
