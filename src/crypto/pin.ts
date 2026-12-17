import type { PinLock } from '../model/types';
import { decryptBytes, encryptBytes } from './aes';
import { base64ToBytes, bytesToBase64, constantTimeEqual, randomBytes } from './bytes';
import { ENCRYPT_ITERATIONS, IV_BYTES, LOCK_ITERATIONS, SALT_BYTES } from './constants';

export const DEFAULT_AUTO_LOCK_SECONDS = 60;

const VERIFIER_PLAINTEXT = 'pick-cards:pin-check:v1';
const THROTTLE_FREE_FAILURES = 5;
const THROTTLE_BASE_MS = 30_000;
const THROTTLE_MAX_MS = 15 * 60_000;

const encoder = new TextEncoder();

export function pinDelayMs(failures: number): number {
  if (failures < THROTTLE_FREE_FAILURES) return 0;
  const doublings = Math.min(failures - THROTTLE_FREE_FAILURES, 30);
  return Math.min(THROTTLE_MAX_MS, THROTTLE_BASE_MS * 2 ** doublings);
}

// A clock moved backwards must not stretch the lock beyond what the failure count allows.
export function effectiveLockedUntil(
  throttle: { failures: number; lockedUntil: number } | undefined,
  now: number,
): number {
  if (!throttle) return 0;
  return Math.min(throttle.lockedUntil, now + pinDelayMs(throttle.failures));
}

function importPin(pin: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, [
    'deriveBits',
    'deriveKey',
  ]);
}

function pbkdf2(salt: Uint8Array<ArrayBuffer>, iterations: number) {
  return { name: 'PBKDF2', hash: 'SHA-256', salt, iterations } as const;
}

export async function deriveVerifier(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const bits = await crypto.subtle.deriveBits(pbkdf2(salt, iterations), await importPin(pin), 256);
  return new Uint8Array(bits);
}

export async function deriveAesKey(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  return crypto.subtle.deriveKey(
    pbkdf2(salt, iterations),
    await importPin(pin),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface CreatedLock {
  pinLock: PinLock;
  key: CryptoKey | null;
}

export async function createPinLock(
  pin: string,
  mode: PinLock['mode'],
  autoLockSeconds: number = DEFAULT_AUTO_LOCK_SECONDS,
  iterations: number = mode === 'lock' ? LOCK_ITERATIONS : ENCRYPT_ITERATIONS,
): Promise<CreatedLock> {
  const salt = randomBytes(SALT_BYTES);
  if (mode === 'lock') {
    const verifier = bytesToBase64(await deriveVerifier(pin, salt, iterations));
    return {
      pinLock: { mode, salt: bytesToBase64(salt), verifier, iterations, autoLockSeconds },
      key: null,
    };
  }
  const key = await deriveAesKey(pin, salt, iterations);
  const sealed = await encryptBytes(key, encoder.encode(VERIFIER_PLAINTEXT));
  const joined = new Uint8Array(IV_BYTES + sealed.data.byteLength);
  joined.set(sealed.iv, 0);
  joined.set(new Uint8Array(sealed.data), IV_BYTES);
  return {
    pinLock: {
      mode,
      salt: bytesToBase64(salt),
      verifier: bytesToBase64(joined),
      iterations,
      autoLockSeconds,
    },
    key,
  };
}

export type UnlockResult = { ok: true; key: CryptoKey | null } | { ok: false };

export async function unlockWithPin(pin: string, lock: PinLock): Promise<UnlockResult> {
  const salt = base64ToBytes(lock.salt);
  if (lock.mode === 'lock') {
    const candidate = await deriveVerifier(pin, salt, lock.iterations);
    return constantTimeEqual(candidate, base64ToBytes(lock.verifier))
      ? { ok: true, key: null }
      : { ok: false };
  }
  const key = await deriveAesKey(pin, salt, lock.iterations);
  const joined = base64ToBytes(lock.verifier);
  try {
    const plain = await decryptBytes(key, {
      iv: joined.slice(0, IV_BYTES),
      data: joined.slice(IV_BYTES).buffer,
    });
    const matches = constantTimeEqual(new Uint8Array(plain), encoder.encode(VERIFIER_PLAINTEXT));
    return matches ? { ok: true, key } : { ok: false };
  } catch {
    return { ok: false };
  }
}
