import {
  isBarcodeFormat,
  isHexColor,
  isNumber,
  isObject,
  type Json,
  isString,
  optional,
} from '../lib/validate';
import type { Card } from '../model/types';

export const BACKUP_APP = 'pick-cards';
export const BACKUP_VERSION = 1;

export interface BackupCover {
  id: string;
  data: string;
  original?: string;
}

export interface Backup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  encrypted: false;
  cards: Card[];
  covers: BackupCover[];
}

export type BackupErrorKind = 'not-json' | 'not-pick-cards' | 'unsupported-version' | 'invalid';

export const BACKUP_KDF_NAME = 'PBKDF2-SHA256';
const MAX_KDF_ITERATIONS = 10_000_000;

export interface EncryptedBackup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  encrypted: true;
  kdf: { name: typeof BACKUP_KDF_NAME; salt: string; iterations: number };
  iv: string;
  data: string;
}

export type ParseResult =
  | { ok: true; backup: Backup }
  | { ok: true; encrypted: EncryptedBackup }
  | { ok: false; error: BackupErrorKind };

export function buildBackup(
  cards: readonly Card[],
  covers: readonly BackupCover[],
  exportedAt: Date = new Date(),
): Backup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    encrypted: false,
    cards: [...cards],
    covers: [...covers],
  };
}

export function parseCard(value: unknown): Card | null {
  if (!isObject(value)) return null;
  const { id, name, number, displayNumber, format, color, coverImageId, note } = value;
  const { favorite, order, createdAt, updatedAt, lastUsedAt } = value;
  if (!isString(id) || id === '' || !isString(name) || !isString(number)) return null;
  if (!isBarcodeFormat(format) || !isHexColor(color)) return null;
  if (typeof favorite !== 'boolean') return null;
  if (!isNumber(order) || !isNumber(createdAt) || !isNumber(updatedAt)) return null;
  if (!optional(displayNumber, isString) || !optional(coverImageId, isString)) return null;
  if (!optional(note, isString) || !optional(lastUsedAt, isNumber)) return null;
  const card: Card = {
    id,
    name,
    number,
    format,
    color,
    favorite,
    order,
    createdAt,
    updatedAt,
  };
  if (displayNumber !== undefined) card.displayNumber = displayNumber;
  if (coverImageId !== undefined) card.coverImageId = coverImageId;
  if (note !== undefined) card.note = note;
  if (lastUsedAt !== undefined) card.lastUsedAt = lastUsedAt;
  return card;
}

const isDataUrl = (value: unknown): value is string =>
  isString(value) && /^data:[^,]*,/.test(value);

function parseCover(value: unknown): BackupCover | null {
  if (!isObject(value)) return null;
  const { id, data, original } = value;
  if (!isString(id) || id === '' || !isDataUrl(data)) return null;
  if (!optional(original, isDataUrl)) return null;
  return original === undefined ? { id, data } : { id, data, original };
}

function parseAll<T>(items: unknown[], parse: (item: unknown) => T | null, key: (t: T) => string) {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const parsed = parse(item);
    if (!parsed || seen.has(key(parsed))) return null;
    seen.add(key(parsed));
    result.push(parsed);
  }
  return result;
}

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP) return { ok: false, error: 'not-pick-cards' };
  if (!isNumber(raw.version)) return { ok: false, error: 'invalid' };
  if (raw.version !== BACKUP_VERSION) return { ok: false, error: 'unsupported-version' };
  if (!isString(raw.exportedAt)) return { ok: false, error: 'invalid' };
  if (raw.encrypted === true) {
    const encrypted = parseEnvelope(raw, raw.exportedAt);
    return encrypted ? { ok: true, encrypted } : { ok: false, error: 'invalid' };
  }
  if (raw.encrypted !== false) return { ok: false, error: 'invalid' };
  const backup = parsePayload(raw.cards, raw.covers, raw.exportedAt);
  return backup ? { ok: true, backup } : { ok: false, error: 'invalid' };
}

export function parsePayload(cards: unknown, covers: unknown, exportedAt: string): Backup | null {
  if (!Array.isArray(cards) || !Array.isArray(covers)) return null;
  const parsedCards = parseAll(cards, parseCard, (c) => c.id);
  const parsedCovers = parseAll(covers, parseCover, (c) => c.id);
  if (!parsedCards || !parsedCovers) return null;
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt,
    encrypted: false,
    cards: parsedCards,
    covers: parsedCovers,
  };
}

function isBase64(value: unknown): value is string {
  if (!isString(value) || value === '') return false;
  try {
    atob(value);
    return true;
  } catch {
    return false;
  }
}

function parseEnvelope(raw: Json, exportedAt: string): EncryptedBackup | null {
  const { kdf, iv, data } = raw;
  if (!isObject(kdf) || !isBase64(iv) || !isBase64(data)) return null;
  const { name, salt, iterations } = kdf;
  if (name !== BACKUP_KDF_NAME || !isBase64(salt)) return null;
  if (!isNumber(iterations) || !Number.isInteger(iterations)) return null;
  if (iterations < 1 || iterations > MAX_KDF_ITERATIONS) return null;
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt,
    encrypted: true,
    kdf: { name, salt, iterations },
    iv,
    data,
  };
}

const compact = (value: string): string => value.replace(/\s+/g, '');
export const duplicateKey = (card: Pick<Card, 'format' | 'number'>): string =>
  `${card.format}\u0000${compact(card.number)}`;

export function mergePlan(
  existing: readonly Card[],
  incoming: readonly Card[],
): { add: Card[]; duplicates: Card[] } {
  const seen = new Set(existing.map(duplicateKey));
  const add: Card[] = [];
  const duplicates: Card[] = [];
  for (const card of incoming) {
    const key = duplicateKey(card);
    if (seen.has(key)) {
      duplicates.push(card);
    } else {
      seen.add(key);
      add.push(card);
    }
  }
  return { add, duplicates };
}

export interface ImportPlan {
  cards: Card[];
  covers: BackupCover[];
  skipped: number;
}

export interface ImportContext {
  existingCards: readonly Card[];
  existingCoverIds: ReadonlySet<string>;
  newId?: () => string;
}

export function planImport(
  backup: Backup,
  mode: 'merge' | 'replace',
  { existingCards, existingCoverIds, newId = () => crypto.randomUUID() }: ImportContext,
): ImportPlan {
  const byOrder = [...backup.cards].sort((a, b) => a.order - b.order);
  const coverById = new Map(backup.covers.map((c) => [c.id, c]));

  if (mode === 'replace') {
    const seen = new Set<string>();
    const covers: BackupCover[] = [];
    const cards = byOrder.map((source): Card => {
      const card = withKnownCover(source, coverById);
      const cover = card.coverImageId ? coverById.get(card.coverImageId) : undefined;
      if (!cover) return card;
      const id = seen.has(cover.id) ? newId() : cover.id;
      seen.add(id);
      covers.push({ ...cover, id });
      return id === cover.id ? card : { ...card, coverImageId: id };
    });
    return { cards, covers, skipped: 0 };
  }

  const { add, duplicates } = mergePlan(existingCards, byOrder);
  const takenCards = new Set(existingCards.map((c) => c.id));
  const takenCovers = new Set(existingCoverIds);
  let order = existingCards.reduce((max, c) => Math.max(max, c.order), -1) + 1;
  const covers: BackupCover[] = [];
  const cards = add.map((source): Card => {
    const card = withKnownCover(source, coverById);
    const next: Card = { ...card, order: order++ };
    if (takenCards.has(next.id)) next.id = newId();
    takenCards.add(next.id);
    const cover = next.coverImageId ? coverById.get(next.coverImageId) : undefined;
    if (cover) {
      const id = takenCovers.has(cover.id) ? newId() : cover.id;
      takenCovers.add(id);
      next.coverImageId = id;
      covers.push({ ...cover, id });
    }
    return next;
  });
  return { cards, covers, skipped: duplicates.length };
}

function withKnownCover(card: Card, coverById: ReadonlyMap<string, BackupCover>): Card {
  if (!card.coverImageId || coverById.has(card.coverImageId)) return card;
  const copy = { ...card };
  delete copy.coverImageId;
  return copy;
}
