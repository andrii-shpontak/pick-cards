import { decryptJson, decryptBytes, encryptBytes, encryptJson } from '../crypto/aes';
import { parseCard } from '../backup/format';
import type { Card, CoverImage } from '../model/types';
import { isObject } from '../lib/validate';

export interface EncryptedCard {
  id: string;
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

export interface EncryptedCover {
  id: string;
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
  type: string;
  originalIv?: Uint8Array<ArrayBuffer>;
  original?: ArrayBuffer;
  originalType?: string;
}

export const isEncryptedCard = (record: Card | EncryptedCard): record is EncryptedCard =>
  'iv' in record;

export const isEncryptedCover = (record: CoverImage | EncryptedCover): record is EncryptedCover =>
  'iv' in record;

function requireKey(key: CryptoKey | null): CryptoKey {
  if (!key) throw new Error('Encrypted record without a key');
  return key;
}

export async function encodeCard(card: Card, key: CryptoKey | null): Promise<Card | EncryptedCard> {
  if (!key) return card;
  const { id, ...rest } = card;
  return { id, ...(await encryptJson(key, rest)) };
}

export async function decodeCard(
  record: Card | EncryptedCard,
  key: CryptoKey | null,
): Promise<Card> {
  if (!isEncryptedCard(record)) return record;
  const body = await decryptJson(requireKey(key), record);
  if (!isObject(body)) throw new Error('Corrupt card record');
  const card = parseCard({ ...body, id: record.id });
  if (!card) throw new Error('Corrupt card record');
  return card;
}

export async function encodeCover(
  cover: CoverImage,
  key: CryptoKey | null,
): Promise<CoverImage | EncryptedCover> {
  if (!key) return cover;
  const main = await encryptBytes(key, await cover.blob.arrayBuffer());
  const record: EncryptedCover = { id: cover.id, ...main, type: cover.blob.type };
  if (cover.original) {
    const original = await encryptBytes(key, await cover.original.arrayBuffer());
    record.originalIv = original.iv;
    record.original = original.data;
    record.originalType = cover.original.type;
  }
  return record;
}

export async function decodeCover(
  record: CoverImage | EncryptedCover,
  key: CryptoKey | null,
): Promise<CoverImage> {
  if (!isEncryptedCover(record)) return record;
  const k = requireKey(key);
  const blob = new Blob([await decryptBytes(k, record)], { type: record.type });
  const cover: CoverImage = { id: record.id, blob };
  if (record.originalIv && record.original) {
    const bytes = await decryptBytes(k, { iv: record.originalIv, data: record.original });
    cover.original = new Blob([bytes], { type: record.originalType ?? '' });
  }
  return cover;
}
