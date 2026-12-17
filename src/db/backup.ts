import type { Card, CoverImage } from '../model/types';
import { activeKey } from '../crypto/session';
import { writeAtomically } from './atomic';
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
  await writeAtomically(['cards', 'covers'], (tx, track) => {
    if (replace) {
      track(tx.objectStore('cards').clear());
      track(tx.objectStore('covers').clear());
    }
    for (const cover of coverRecords) track(tx.objectStore('covers').put(cover));
    for (const card of cardRecords) track(tx.objectStore('cards').put(card));
  });
}
