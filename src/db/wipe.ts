import { getDb } from './db';

export async function wipeAll(): Promise<void> {
  const tx = (await getDb()).transaction(['cards', 'covers', 'settings'], 'readwrite');
  tx.done.catch(() => undefined);
  try {
    for (const name of ['cards', 'covers', 'settings'] as const)
      tx.objectStore(name)
        .clear()
        .catch(() => undefined);
    await tx.done;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // Already aborted.
    }
    throw error;
  }
}
