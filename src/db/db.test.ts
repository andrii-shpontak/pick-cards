import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeCard } from '../test/factories';
import { DEFAULT_SETTINGS } from '../model/types';
import { clearCards, deleteCard, getAllCards, putCard, putCards } from './cards';
import { clearCovers, deleteCover, getAllCovers, getCover, putCover } from './covers';
import { closeDb, getDb } from './db';
import { getSettings, putSettings } from './settings';

beforeEach(async () => {
  await clearCards();
  await clearCovers();
});

afterEach(async () => {
  await closeDb();
});

describe('cards repository', () => {
  it('writes, reads, updates and deletes', async () => {
    const card = makeCard({ name: 'АТБ' });
    await putCard(card);
    expect(await getAllCards()).toEqual([card]);

    await putCard({ ...card, name: 'SPAR' });
    expect((await getAllCards())[0]?.name).toBe('SPAR');

    await deleteCard(card.id);
    expect(await getAllCards()).toEqual([]);
  });

  it('putCards stores the whole batch', async () => {
    await putCards([makeCard(), makeCard(), makeCard()]);
    expect(await getAllCards()).toHaveLength(3);
  });

  it('putCards is atomic when a record cannot be stored', async () => {
    const bad = { ...makeCard(), id: undefined } as unknown as ReturnType<typeof makeCard>;
    await expect(putCards([makeCard(), bad])).rejects.toBeDefined();
    expect(await getAllCards()).toEqual([]);
  });

  it('survives closing and reopening the database', async () => {
    const card = makeCard();
    await putCard(card);
    await closeDb();
    expect(await getAllCards()).toEqual([card]);
  });
});

describe('covers repository', () => {
  it('writes, reads and deletes', async () => {
    const blob = new Blob(['x'], { type: 'image/webp' });
    await putCover({ id: 'c1', blob });
    expect((await getCover('c1'))?.id).toBe('c1');
    expect(await getAllCovers()).toHaveLength(1);
    await deleteCover('c1');
    expect(await getCover('c1')).toBeUndefined();
  });
});

describe('settings repository', () => {
  it('returns defaults when nothing is stored', async () => {
    const db = await getDb();
    await db.clear('settings');
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('merges stored value over defaults', async () => {
    const db = await getDb();
    await db.put('settings', { theme: 'dark' } as never, 'app');
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  it('persists settings', async () => {
    await putSettings({ ...DEFAULT_SETTINGS, onboardingDone: true });
    await closeDb();
    expect((await getSettings()).onboardingDone).toBe(true);
  });
});
