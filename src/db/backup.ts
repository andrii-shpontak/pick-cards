import type { Card, CoverImage } from '../model/types';
import { getDb } from './db';

export async function writeImport(
  cards: readonly Card[],
  covers: readonly CoverImage[],
  replace: boolean,
): Promise<void> {
  const tx = (await getDb()).transaction(['cards', 'covers'], 'readwrite');
  tx.done.catch(() => undefined);
  try {
    if (replace) {
      tx.objectStore('cards')
        .clear()
        .catch(() => undefined);
      tx.objectStore('covers')
        .clear()
        .catch(() => undefined);
    }
    for (const cover of covers)
      tx.objectStore('covers')
        .put(cover)
        .catch(() => undefined);
    for (const card of cards)
      tx.objectStore('cards')
        .put(card)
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
