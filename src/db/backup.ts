import type { Card, CoverImage } from '../model/types';
import { activeKey } from '../crypto/session';
import { getDb } from './db';
import { encodeCard, encodeCover } from './encrypted';

export async function writeImport(
  cards: readonly Card[],
  covers: readonly CoverImage[],
  replace: boolean,
): Promise<void> {
  const key = activeKey();
  const [cardRecords, coverRecords] = await Promise.all([
    Promise.all(cards.map((card) => encodeCard(card, key))),
    Promise.all(covers.map((cover) => encodeCover(cover, key))),
  ]);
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
    for (const cover of coverRecords)
      tx.objectStore('covers')
        .put(cover)
        .catch(() => undefined);
    for (const card of cardRecords)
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
