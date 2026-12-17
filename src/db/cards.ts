import type { Card } from '../model/types';
import { activeKey } from '../crypto/session';
import { getDb } from './db';
import { decodeCard, encodeCard } from './encrypted';

export async function getAllCards(): Promise<Card[]> {
  const key = activeKey();
  const records = await (await getDb()).getAll('cards');
  return Promise.all(records.map((record) => decodeCard(record, key)));
}

export async function putCard(card: Card): Promise<void> {
  const record = await encodeCard(card, activeKey());
  await (await getDb()).put('cards', record);
}

export async function putCards(cards: readonly Card[]): Promise<void> {
  const key = activeKey();
  // Encrypt first: awaiting anything but IndexedDB requests would auto-commit the transaction.
  const records = await Promise.all(cards.map((card) => encodeCard(card, key)));
  const tx = (await getDb()).transaction('cards', 'readwrite');
  // put() throws synchronously on an invalid key, before the transaction can abort itself,
  // so abort by hand; failures are reported once, through the rethrown error.
  tx.done.catch(() => undefined);
  try {
    for (const record of records) tx.store.put(record).catch(() => undefined);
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

export async function deleteCard(id: string): Promise<void> {
  await (await getDb()).delete('cards', id);
}

export async function clearCards(): Promise<void> {
  await (await getDb()).clear('cards');
}
