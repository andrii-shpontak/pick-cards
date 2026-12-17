import type { Settings } from '../model/types';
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

  const tx = db.transaction(['cards', 'covers', 'settings'], 'readwrite');
  tx.done.catch(() => undefined);
  try {
    const cardStore = tx.objectStore('cards');
    const coverStore = tx.objectStore('covers');
    cardStore.clear().catch(() => undefined);
    coverStore.clear().catch(() => undefined);
    for (const record of cards) cardStore.put(record).catch(() => undefined);
    for (const record of covers) coverStore.put(record).catch(() => undefined);
    tx.objectStore('settings')
      .put(settings, SETTINGS_KEY)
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
  const tx = db.transaction(['cards', 'covers'], 'readwrite');
  tx.done.catch(() => undefined);
  try {
    for (const record of cards)
      tx.objectStore('cards')
        .put(record)
        .catch(() => undefined);
    for (const record of covers)
      tx.objectStore('covers')
        .put(record)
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
  return count;
}
