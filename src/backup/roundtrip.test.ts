import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const showToast = vi.hoisted(() => vi.fn());
vi.mock('../components/toastStore', () => ({ showToast, dismissAllToasts: vi.fn() }));

import { clearCards, getAllCards } from '../db/cards';
import { clearCovers, getAllCovers, putCover } from '../db/covers';
import { closeDb } from '../db/db';
import { makeCard } from '../test/factories';
import { exportBackup, importBackup, loadApp, resetStore } from '../state/store';
import { parseBackup } from './format';
import { putCard } from '../db/cards';

async function bytes(blob: Blob): Promise<number[]> {
  return [...new Uint8Array(await blob.arrayBuffer())];
}

beforeEach(async () => {
  await closeDb();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('pick-cards');
    req.onsuccess = () => resolve();
  });
  resetStore();
  showToast.mockClear();
});

async function seed() {
  const cardA = makeCard({
    id: 'a',
    name: 'А',
    number: '111',
    order: 2,
    favorite: true,
    note: 'пін 1234',
    color: '#123ABC',
    coverImageId: 'c1',
  });
  const cardB = makeCard({ id: 'b', name: 'Б', number: '222', order: 0, displayNumber: '2 2 2' });
  await putCard(cardA);
  await putCard(cardB);
  await putCover({
    id: 'c1',
    blob: new Blob([new Uint8Array([0, 1, 2, 250, 255])], { type: 'image/webp' }),
    original: new Blob([new Uint8Array([9, 8, 7])], { type: 'image/jpeg' }),
  });
  await loadApp();
  return [cardA, cardB];
}

describe('backup round trip', () => {
  it('restores cards, order and cover bytes after replace', async () => {
    await seed();
    const text = JSON.stringify(await exportBackup());
    await clearCards();
    await clearCovers();
    resetStore();
    await loadApp();

    const parsed = parseBackup(text);
    if (!parsed.ok || !('backup' in parsed)) throw new Error('parse failed');
    const result = await importBackup(parsed.backup, 'replace');
    expect(result).toEqual({ added: 2, skipped: 0 });

    const cards = (await getAllCards()).sort((x, y) => x.order - y.order);
    expect(cards.map((c) => c.id)).toEqual(['b', 'a']);
    expect(cards[1]).toMatchObject({
      favorite: true,
      note: 'пін 1234',
      color: '#123ABC',
      coverImageId: 'c1',
    });
    expect(cards[0]?.displayNumber).toBe('2 2 2');
    const [cover] = await getAllCovers();
    expect(await bytes(cover!.blob)).toEqual([0, 1, 2, 250, 255]);
    expect(await bytes(cover!.original!)).toEqual([9, 8, 7]);
    expect(cover!.blob.type).toBe('image/webp');
  });

  it('merge skips duplicates and remaps colliding ids', async () => {
    await seed();
    const backup = await exportBackup();
    const extra = makeCard({ id: 'a', number: '333', order: 0, coverImageId: 'c1' });
    backup.cards.push(extra);
    backup.covers.push({ id: 'c1x', data: 'data:image/webp;base64,AAEC' });
    const result = await importBackup(backup, 'merge');
    expect(result).toEqual({ added: 1, skipped: 2 });
    const cards = (await getAllCards()).sort((x, y) => x.order - y.order);
    expect(cards).toHaveLength(3);
    const added = cards[2]!;
    expect(added.number).toBe('333');
    expect(added.id).not.toBe('a');
    expect(added.order).toBe(3);
    expect(added.coverImageId).not.toBe('c1');
    expect(await getAllCovers()).toHaveLength(2);
  });
});
