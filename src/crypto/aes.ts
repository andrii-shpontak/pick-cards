import { IV_BYTES } from './constants';
import { randomBytes } from './bytes';

export interface Sealed {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export async function encryptBytes(key: CryptoKey, bytes: BufferSource): Promise<Sealed> {
  const iv = randomBytes(IV_BYTES);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv, data };
}

export function decryptBytes(key: CryptoKey, sealed: Sealed): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv }, key, sealed.data);
}

export function encryptJson(key: CryptoKey, value: unknown): Promise<Sealed> {
  return encryptBytes(key, encoder.encode(JSON.stringify(value)));
}

export async function decryptJson(key: CryptoKey, sealed: Sealed): Promise<unknown> {
  const parsed: unknown = JSON.parse(decoder.decode(await decryptBytes(key, sealed)));
  return parsed;
}
