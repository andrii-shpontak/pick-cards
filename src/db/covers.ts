import type { CoverImage } from '../model/types';
import { activeKey } from '../crypto/session';
import { getDb } from './db';
import { decodeCover, encodeCover } from './encrypted';

export async function getCover(id: string): Promise<CoverImage | undefined> {
  const key = activeKey();
  const record = await (await getDb()).get('covers', id);
  return record ? decodeCover(record, key) : undefined;
}

export async function getAllCovers(): Promise<CoverImage[]> {
  const key = activeKey();
  const records = await (await getDb()).getAll('covers');
  return Promise.all(records.map((record) => decodeCover(record, key)));
}

export async function putCover(cover: CoverImage): Promise<void> {
  const record = await encodeCover(cover, activeKey());
  await (await getDb()).put('covers', record);
}

export async function deleteCover(id: string): Promise<void> {
  await (await getDb()).delete('covers', id);
}

export async function clearCovers(): Promise<void> {
  await (await getDb()).clear('covers');
}
