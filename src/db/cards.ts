import type { Card } from '../model/types';
import { activeKey } from '../crypto/session';
import { writeAtomically } from './atomic';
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
  const records = await Promise.all(cards.map((card) => encodeCard(card, key)));
  await writeAtomically(['cards'], (tx, track) => {
    for (const record of records) track(tx.objectStore('cards').put(record));
  });
}

export async function deleteCard(id: string): Promise<void> {
  await (await getDb()).delete('cards', id);
}

export async function clearCards(): Promise<void> {
  await (await getDb()).clear('cards');
}
