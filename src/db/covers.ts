import type { CoverImage } from '../model/types';
import { getDb } from './db';

export async function getCover(id: string): Promise<CoverImage | undefined> {
  return (await getDb()).get('covers', id);
}

export async function getAllCovers(): Promise<CoverImage[]> {
  return (await getDb()).getAll('covers');
}

export async function putCover(cover: CoverImage): Promise<void> {
  await (await getDb()).put('covers', cover);
}

export async function deleteCover(id: string): Promise<void> {
  await (await getDb()).delete('covers', id);
}

export async function clearCovers(): Promise<void> {
  await (await getDb()).clear('covers');
}
