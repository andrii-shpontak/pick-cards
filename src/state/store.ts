import { useMemo, useSyncExternalStore } from 'react';
import { writeImport } from '../db/backup';
import { deleteCard as dbDeleteCard, getAllCards, putCard, putCards } from '../db/cards';
import { deleteCover, getAllCovers, getCover, putCover } from '../db/covers';
import { blobToDataUrl, dataUrlToBlob } from '../backup/blob';
import { buildBackup, planImport, type Backup, type BackupCover } from '../backup/format';
import { getSettings, putSettings } from '../db/settings';
import { getT } from '../i18n';
import { pushRecentColor } from '../lib/color';
import {
  DEFAULT_SETTINGS,
  type Card,
  type CoverImage,
  type PinLock,
  type Settings,
} from '../model/types';
import { activeKey, clearSessionKey, isEncryptedSession, setSession } from '../crypto/session';
import { effectiveLockedUntil } from '../crypto/pin';
import { getDb } from '../db/db';
import { encryptPlainRecords } from '../db/reencrypt';
import { wipeAll } from '../db/wipe';
import { dismissAllToasts, showToast } from '../components/toastStore';
import { clearFormSnapshot, takeScanDraft } from './scanDraft';
import { clearCoverCache } from './covers';
import { sortByOrder } from './selectors';

export interface AppState {
  status: 'loading' | 'locked' | 'ready' | 'error';
  cards: Card[];
  settings: Settings;
}

export type NewCardInput = Omit<Card, 'id' | 'order' | 'createdAt' | 'updatedAt' | 'favorite'> & {
  favorite?: boolean;
};

export type CardPatch = Partial<Omit<Card, 'id' | 'createdAt'>>;

export type CoverChange = { type: 'set'; cover: CoverImage } | { type: 'remove' };

let state: AppState = { status: 'loading', cards: [], settings: DEFAULT_SETTINGS };
const listeners = new Set<() => void>();
let writes: Promise<void> = Promise.resolve();
// Covers of deleted cards, kept so that undoing a delete can bring the image back.
const removedCovers = new Map<string, CoverImage>();

function setState(patch: Partial<AppState>): void {
  // A write that finishes after locking must not bring cards back into memory.
  if ('cards' in patch && !('status' in patch) && state.status !== 'ready') return;
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export function serialize<T>(task: () => Promise<T>): Promise<T> {
  const run = writes.then(task);
  writes = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function persist(write: () => Promise<void>): Promise<void> {
  return serialize(write).catch((error: unknown) => {
    console.error('Failed to persist app data', error);
    showToast(getT().errors.saveFailed);
  });
}

export function resetStore(): void {
  removedCovers.clear();
  clearCoverCache();
  dismissAllToasts();
  writes = Promise.resolve();
  setSession({ encrypted: false, key: null });
  setState({ status: 'loading', cards: [], settings: DEFAULT_SETTINGS });
}

function clampThrottle(settings: Settings): Settings {
  const { pinThrottle } = settings;
  if (!pinThrottle) return settings;
  const lockedUntil = effectiveLockedUntil(pinThrottle, Date.now());
  if (lockedUntil >= pinThrottle.lockedUntil) return settings;
  return { ...settings, pinThrottle: { ...pinThrottle, lockedUntil } };
}

export async function startApp(): Promise<void> {
  try {
    const stored = await getSettings();
    const settings = clampThrottle(stored);
    if (settings !== stored) await putSettings(settings);
    const { pinLock } = settings;
    if (!pinLock) {
      await loadApp();
      return;
    }
    setSession({ encrypted: pinLock.mode === 'encrypt', key: null });
    setState({ status: 'locked', cards: [], settings });
  } catch (error) {
    console.error('Failed to load app data', error);
    setState({ status: 'error' });
  }
}

export async function lockNow(): Promise<void> {
  if (!state.settings.pinLock || state.status !== 'ready') return;
  setState({ status: 'locked', cards: [] });
  removedCovers.clear();
  clearCoverCache();
  dismissAllToasts();
  takeScanDraft();
  clearFormSnapshot();
  // Queued writes still need the key; a running mode switch must finish before it is dropped.
  await serialize(async () => clearSessionKey());
}

// A PIN removed while the app was locking leaves a lock screen with nothing to unlock.
export async function resumeIfUnprotected(): Promise<void> {
  if (state.status === 'locked' && !state.settings.pinLock) await loadApp();
}

export function applyPinLock(pinLock: PinLock | null): void {
  const settings: Settings = { ...state.settings, pinLock };
  delete settings.pinThrottle;
  setState({ settings });
}

export async function loadApp(): Promise<void> {
  try {
    if (state.settings.pinLock?.mode === 'encrypt' && isEncryptedSession()) {
      const key = activeKey();
      if (key) {
        await serialize(async () => {
          if ((await encryptPlainRecords(key)) > 0)
            console.warn('Found unencrypted records in an encrypted store and re-encrypted them');
        });
      }
    }
    const [cards, settings] = await Promise.all([getAllCards(), getSettings()]);
    setState({ status: 'ready', cards: sortByOrder(cards), settings });
  } catch (error) {
    console.error('Failed to load app data', error);
    setState({ status: 'error' });
  }
}

export async function addCard(input: NewCardInput, coverChange?: CoverChange): Promise<Card> {
  const now = Date.now();
  const card: Card = {
    ...input,
    favorite: input.favorite ?? false,
    id: crypto.randomUUID(),
    order: state.cards.reduce((max, c) => Math.max(max, c.order), -1) + 1,
    createdAt: now,
    updatedAt: now,
  };
  if (coverChange?.type === 'set') {
    const { cover } = coverChange;
    card.coverImageId = cover.id;
    await persist(async () => {
      await putCover(cover);
      await putCard(card);
      setState({ cards: [...state.cards, card] });
    });
    return card;
  }
  setState({ cards: [...state.cards, card] });
  await persist(() => putCard(card));
  return card;
}

async function commitCard(next: Card, previous?: Card, coverChange?: CoverChange): Promise<void> {
  const apply = () => setState({ cards: state.cards.map((c) => (c.id === next.id ? next : c)) });
  if (!coverChange) {
    apply();
    await persist(() => putCard(next));
    return;
  }
  // The cover must be stored before the card shows up with its id, or the first lookup misses it.
  await persist(async () => {
    if (coverChange.type === 'set') await putCover(coverChange.cover);
    await putCard(next);
    apply();
    const oldId = previous?.coverImageId;
    if (oldId && oldId !== next.coverImageId) await deleteCover(oldId);
  });
}

export async function updateCard(
  id: string,
  patch: CardPatch,
  coverChange?: CoverChange,
): Promise<Card | undefined> {
  const current = state.cards.find((c) => c.id === id);
  if (!current) return undefined;
  const next: Card = { ...current, ...patch, updatedAt: Date.now() };
  if (next.displayNumber === undefined) delete next.displayNumber;
  if (next.note === undefined) delete next.note;
  if (coverChange?.type === 'set') next.coverImageId = coverChange.cover.id;
  else if (coverChange?.type === 'remove') delete next.coverImageId;
  await commitCard(next, current, coverChange);
  return next;
}

export async function deleteCard(id: string): Promise<Card | undefined> {
  const card = state.cards.find((c) => c.id === id);
  if (!card) return undefined;
  setState({ cards: state.cards.filter((c) => c.id !== id) });
  const { coverImageId } = card;
  await persist(async () => {
    if (coverImageId) {
      const cover = await getCover(coverImageId);
      if (cover) removedCovers.set(id, cover);
      await deleteCover(coverImageId);
    }
    await dbDeleteCard(id);
  });
  return card;
}

export async function restoreCard(card: Card): Promise<void> {
  if (state.status !== 'ready') return;
  if (state.cards.some((c) => c.id === card.id)) return;
  await persist(async () => {
    const cover = removedCovers.get(card.id);
    removedCovers.delete(card.id);
    if (cover) await putCover(cover);
    await putCard(card);
    setState({ cards: [...state.cards, card] });
  });
}

export async function toggleFavorite(id: string): Promise<void> {
  const current = state.cards.find((c) => c.id === id);
  if (current) await updateCard(id, { favorite: !current.favorite });
}

export async function reorderCards(changed: readonly Card[]): Promise<void> {
  if (changed.length === 0) return;
  const byId = new Map(changed.map((card) => [card.id, card]));
  setState({ cards: state.cards.map((c) => byId.get(c.id) ?? c) });
  await persist(() => putCards(changed));
}

export async function markUsed(id: string): Promise<void> {
  const current = state.cards.find((c) => c.id === id);
  if (current) await commitCard({ ...current, lastUsedAt: Date.now() });
}

// For use inside a serialized task, where updateSettings would wait on its own task.
export async function writeSettingsNow(patch: Partial<Settings>): Promise<void> {
  setState({ settings: { ...state.settings, ...patch } });
  await putSettings(state.settings);
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  setState({ settings: { ...state.settings, ...patch } });
  // Written from the state at execution time, so a mode switch ahead in the queue is not undone.
  await persist(() => putSettings(state.settings));
}

export async function deleteAllData(): Promise<void> {
  await serialize(wipeAll);
  resetStore();
  await loadApp();
}

export async function rememberColor(color: string): Promise<void> {
  const current = state.settings.recentColors ?? [];
  const next = pushRecentColor(current, color);
  if (next.length === current.length && next.every((c, i) => c === current[i])) return;
  await updateSettings({ recentColors: next });
}

export async function exportBackup(): Promise<Backup> {
  await writes;
  const cards = sortByOrder(state.cards);
  const used = new Set(cards.flatMap((c) => (c.coverImageId ? [c.coverImageId] : [])));
  const covers: BackupCover[] = [];
  for (const cover of await getAllCovers()) {
    if (!used.has(cover.id)) continue;
    const entry: BackupCover = { id: cover.id, data: await blobToDataUrl(cover.blob) };
    if (cover.original) entry.original = await blobToDataUrl(cover.original);
    covers.push(entry);
  }
  return buildBackup(cards, covers);
}

export interface ImportResult {
  added: number;
  skipped: number;
}

export async function importBackup(
  backup: Backup,
  mode: 'merge' | 'replace',
): Promise<ImportResult | null> {
  const existingCoverIds = new Set(await (await getDb()).getAllKeys('covers'));
  const plan = planImport(backup, mode, { existingCards: state.cards, existingCoverIds });
  const covers: CoverImage[] = plan.covers.map((c) => {
    const cover: CoverImage = { id: c.id, blob: dataUrlToBlob(c.data) };
    if (c.original) cover.original = dataUrlToBlob(c.original);
    return cover;
  });
  let written = false;
  await persist(async () => {
    await writeImport(plan.cards, covers, mode === 'replace');
    if (mode === 'replace') {
      removedCovers.clear();
      clearCoverCache();
      dismissAllToasts();
      setState({ cards: plan.cards });
    } else {
      setState({ cards: [...state.cards, ...plan.cards] });
    }
    written = true;
  });
  return written ? { added: plan.cards.length, skipped: plan.skipped } : null;
}

export function subscribeAppState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): AppState {
  return state;
}

export const getAppState = getSnapshot;

export function useAppState(): AppState {
  return useSyncExternalStore(subscribeAppState, getSnapshot);
}

export function useCards(): Card[] {
  const { cards } = useAppState();
  return useMemo(() => sortByOrder(cards), [cards]);
}

export function useCard(id: string | undefined): Card | undefined {
  const { cards } = useAppState();
  return cards.find((c) => c.id === id);
}

export function useSettings(): Settings {
  return useAppState().settings;
}
