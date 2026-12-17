import { FORMAT_ORDER } from '../barcode/formats';
import type { BarcodeFormat } from '../model/types';

export type Json = Record<string, unknown>;

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const isString = (value: unknown): value is string => typeof value === 'string';

export const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function optional<T>(value: unknown, guard: (v: unknown) => v is T): value is T | undefined {
  return value === undefined || guard(value);
}

const FORMATS: ReadonlySet<string> = new Set(FORMAT_ORDER);

export const isBarcodeFormat = (value: unknown): value is BarcodeFormat =>
  isString(value) && FORMATS.has(value);

export const isHexColor = (value: unknown): value is string =>
  isString(value) && /^#[0-9a-f]{6}$/i.test(value);
