import type { Card } from '../model/types';
import { getDb } from './db';

export async function getAllCards(): Promise<Card[]> {
  return (await getDb()).getAll('cards');
}

export async function putCard(card: Card): Promise<void> {
  await (await getDb()).put('cards', card);
}

export async function putCards(cards: readonly Card[]): Promise<void> {
  const tx = (await getDb()).transaction('cards', 'readwrite');
  // put() throws synchronously on an invalid key, before the transaction can abort itself,
  // so abort by hand; failures are reported once, through the rethrown error.
  tx.done.catch(() => undefined);
  try {
    for (const card of cards) tx.store.put(card).catch(() => undefined);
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
