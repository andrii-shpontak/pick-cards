import {
  isBarcodeFormat,
  isHexColor,
  isNumber,
  isObject,
  isString,
  optional,
} from '../lib/validate';
import type { Card } from '../model/types';

export interface SharePayload {
  v: 1;
  n: string;
  num: string;
  f: Card['format'];
  c: string;
  note?: string;
  dn?: string;
}

export const MAX_PARAM_LENGTH = 4000;
export const MAX_NAME = 200;
export const MAX_NUMBER = 500;
export const MAX_NOTE = 1000;
// A QR code stops fitting a phone camera well before the format's own capacity.
export const QR_MAX_URL_LENGTH = 2300;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(param: string): string {
  const binary = atob(param.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodeShare(card: Card): string {
  const payload: SharePayload = {
    v: 1,
    n: card.name.slice(0, MAX_NAME),
    num: card.number.slice(0, MAX_NUMBER),
    f: card.format,
    c: card.color,
  };
  if (card.note) payload.note = card.note.slice(0, MAX_NOTE);
  if (card.displayNumber) payload.dn = card.displayNumber.slice(0, MAX_NUMBER);
  return toBase64Url(JSON.stringify(payload));
}

export function decodeShare(param: string): SharePayload | null {
  if (param.length === 0 || param.length > MAX_PARAM_LENGTH || !/^[A-Za-z0-9_-]+$/.test(param)) {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(param));
  } catch {
    return null;
  }
  if (!isObject(raw) || !isNumber(raw.v) || raw.v !== 1) return null;
  const { n, num, f, c, note, dn } = raw;
  if (!isString(n) || n === '' || n.length > MAX_NAME) return null;
  if (!isString(num) || num === '' || num.length > MAX_NUMBER) return null;
  if (!isBarcodeFormat(f) || !isHexColor(c)) return null;
  if (!optional(note, isString) || (note !== undefined && note.length > MAX_NOTE)) return null;
  if (!optional(dn, isString) || (dn !== undefined && dn.length > MAX_NUMBER)) return null;
  const payload: SharePayload = { v: 1, n, num, f, c };
  if (note) payload.note = note;
  if (dn) payload.dn = dn;
  return payload;
}

export function shareUrl(card: Card): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}#/import?c=${encodeShare(card)}`;
}

export function fitsShareLimit(card: Card): boolean {
  return encodeShare(card).length <= MAX_PARAM_LENGTH;
}
