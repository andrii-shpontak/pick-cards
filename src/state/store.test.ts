import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const showToast = vi.hoisted(() => vi.fn());
vi.mock('../components/toastStore', () => ({ showToast, dismissAllToasts: vi.fn() }));

import { getLanguage, getT } from '../i18n';
import { en } from '../i18n/en';
import { uk } from '../i18n/uk';
import { getAllCards } from '../db/cards';
import { closeDb } from '../db/db';
import { putCover, getCover } from '../db/covers';
import { getSettings } from '../db/settings';
import {
  addCard,
  deleteCard,
  loadApp,
  rememberColor,
  markUsed,
  resetStore,
  restoreCard,
  toggleFavorite,
  updateCard,
  updateSettings,
} from './store';

const input = { name: 'АТБ', number: '123', format: 'code128' as const, color: '#000000' };

beforeEach(async () => {
  await closeDb();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('pick-cards');
    req.onsuccess = () => resolve();
  });
  resetStore();
  showToast.mockClear();
  await loadApp();
});

describe('store actions', () => {
  it('adds cards with incrementing order and persists them', async () => {
    const a = await addCard(input);
    const b = await addCard(input);
    expect(a.order).toBe(0);
    expect(b.order).toBe(1);
    expect(a.favorite).toBe(false);
    expect(await getAllCards()).toHaveLength(2);
  });

  it('updateCard bumps updatedAt, markUsed does not', async () => {
    const card = await addCard(input);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(card.updatedAt + 1000);
    const updated = await updateCard(card.id, { name: 'X' });
    expect(updated?.updatedAt).toBe(card.updatedAt + 1000);
    await markUsed(card.id);
    vi.useRealTimers();
    const stored = (await getAllCards())[0];
    expect(stored?.lastUsedAt).toBeDefined();
    expect(stored?.updatedAt).toBe(card.updatedAt + 1000);
  });

  it('toggleFavorite flips the flag', async () => {
    const card = await addCard(input);
    await toggleFavorite(card.id);
    expect((await getAllCards())[0]?.favorite).toBe(true);
  });

  it('delete removes the cover and restore brings both back', async () => {
    const card = await addCard({ ...input, coverImageId: 'cov' });
    await putCover({ id: 'cov', blob: new Blob(['x']) });
    const removed = await deleteCard(card.id);
    expect(removed).toEqual(card);
    expect(await getAllCards()).toEqual([]);
    expect(await getCover('cov')).toBeUndefined();

    await restoreCard(card);
    expect(await getAllCards()).toEqual([card]);
    expect(await getCover('cov')).toBeDefined();
  });

  it('stores a new cover with the card, replaces it and removes it', async () => {
    const first = { id: 'c1', blob: new Blob(['1']) };
    const card = await addCard(input, { type: 'set', cover: first });
    expect(card.coverImageId).toBe('c1');
    expect(await getCover('c1')).toBeDefined();

    const second = { id: 'c2', blob: new Blob(['2']) };
    const replaced = await updateCard(card.id, { name: 'X' }, { type: 'set', cover: second });
    expect(replaced?.coverImageId).toBe('c2');
    expect(await getCover('c1')).toBeUndefined();
    expect(await getCover('c2')).toBeDefined();

    const removed = await updateCard(card.id, {}, { type: 'remove' });
    expect(removed?.coverImageId).toBeUndefined();
    expect('coverImageId' in (removed ?? {})).toBe(false);
    expect(await getCover('c2')).toBeUndefined();
    expect((await getAllCards())[0]?.coverImageId).toBeUndefined();
  });

  it('remembers recent colours, newest first without duplicates', async () => {
    await rememberColor('#111111');
    await rememberColor('#222222');
    await rememberColor('#111111');
    expect((await getSettings()).recentColors).toEqual(['#111111', '#222222']);
  });

  it('updateSettings persists', async () => {
    await updateSettings({ theme: 'dark' });
    expect((await getSettings()).theme).toBe('dark');
  });

  it('reports persistence failures with a toast', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await closeDb();
    const { getDb } = await import('../db/db');
    const db = await getDb();
    vi.spyOn(db, 'put').mockRejectedValue(new Error('boom'));
    await addCard(input);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('active language', () => {
  it('switches the messages with the language setting', async () => {
    await updateSettings({ language: 'en' });
    expect(getLanguage()).toBe('en');
    expect(getT().errors.saveFailed).toBe(en.errors.saveFailed);
    await updateSettings({ language: 'uk' });
    expect(getLanguage()).toBe('uk');
    expect(getT().errors.saveFailed).toBe(uk.errors.saveFailed);
  });

  it('follows the browser language while the setting is automatic', async () => {
    vi.stubGlobal('navigator', { languages: ['uk-UA'] });
    try {
      await updateSettings({ language: 'auto' });
      expect(getLanguage()).toBe('uk');
      vi.stubGlobal('navigator', { languages: ['ru-RU'] });
      expect(getLanguage()).toBe('en');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
