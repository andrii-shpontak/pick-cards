import type { Settings } from '../model/types';
import { writeAtomically } from './atomic';
import { SETTINGS_KEY, getDb } from './db';
import {
  isEncryptedCard,
  isEncryptedCover,
  decodeCard,
  decodeCover,
  encodeCard,
  encodeCover,
} from './encrypted';

// Replaces every record and the settings record in one transaction, so a failure leaves the
// previous state (and the previous verifier) untouched.
export async function reencryptAll(
  oldKey: CryptoKey | null,
  newKey: CryptoKey | null,
  settings: Settings,
): Promise<void> {
  const db = await getDb();
  const [rawCards, rawCovers] = await Promise.all([db.getAll('cards'), db.getAll('covers')]);
  const cards = await Promise.all(
    rawCards.map(async (record) => encodeCard(await decodeCard(record, oldKey), newKey)),
  );
  const covers = await Promise.all(
    rawCovers.map(async (record) => encodeCover(await decodeCover(record, oldKey), newKey)),
  );

  await writeAtomically(['cards', 'covers', 'settings'], (tx, track) => {
    const cardStore = tx.objectStore('cards');
    const coverStore = tx.objectStore('covers');
    track(cardStore.clear());
    track(coverStore.clear());
    for (const record of cards) track(cardStore.put(record));
    for (const record of covers) track(coverStore.put(record));
    track(tx.objectStore('settings').put(settings, SETTINGS_KEY));
  });
}

// Self-heal for records that ended up unencrypted in an encrypted store.
export async function encryptPlainRecords(key: CryptoKey): Promise<number> {
  const db = await getDb();
  const [rawCards, rawCovers] = await Promise.all([db.getAll('cards'), db.getAll('covers')]);
  const plainCards = rawCards.flatMap((record) => (isEncryptedCard(record) ? [] : [record]));
  const plainCovers = rawCovers.flatMap((record) => (isEncryptedCover(record) ? [] : [record]));
  const count = plainCards.length + plainCovers.length;
  if (count === 0) return 0;
  const cards = await Promise.all(plainCards.map((card) => encodeCard(card, key)));
  const covers = await Promise.all(plainCovers.map((cover) => encodeCover(cover, key)));
  await writeAtomically(['cards', 'covers'], (tx, track) => {
    for (const record of cards) track(tx.objectStore('cards').put(record));
    for (const record of covers) track(tx.objectStore('covers').put(record));
  });
  return count;
}
