import { describe, expect, it } from 'vitest';
import { decryptBytes, decryptJson, encryptBytes, encryptJson } from './aes';
import { base64ToBytes, bytesToBase64, constantTimeEqual } from './bytes';
import { ENCRYPT_ITERATIONS, LOCK_ITERATIONS } from './constants';
import {
  createPinLock,
  deriveAesKey,
  effectiveLockedUntil,
  pinDelayMs,
  unlockWithPin,
} from './pin';

const FAST = 1000;

describe('constants', () => {
  it('meet the minimums required by the spec', () => {
    expect(LOCK_ITERATIONS).toBeGreaterThanOrEqual(200_000);
    expect(ENCRYPT_ITERATIONS).toBeGreaterThanOrEqual(600_000);
  });
});

describe('AES-GCM helpers', () => {
  it('round-trips bytes with a fresh IV every time', async () => {
    const key = await deriveAesKey('1234', new Uint8Array(16), FAST);
    const bytes = new Uint8Array([0, 1, 2, 250, 255]);
    const a = await encryptBytes(key, bytes);
    const b = await encryptBytes(key, bytes);
    expect(a.iv).not.toEqual(b.iv);
    expect(new Uint8Array(await decryptBytes(key, a))).toEqual(bytes);
  });

  it('round-trips JSON including Cyrillic text', async () => {
    const key = await deriveAesKey('1234', new Uint8Array(16), FAST);
    const value = { name: 'Сільпо «Фора»', n: [1, 2], note: 'пін 0000' };
    expect(await decryptJson(key, await encryptJson(key, value))).toEqual(value);
  });

  it('rejects a wrong key and tampered data', async () => {
    const key = await deriveAesKey('1234', new Uint8Array(16), FAST);
    const other = await deriveAesKey('4321', new Uint8Array(16), FAST);
    const sealed = await encryptJson(key, { a: 1 });
    await expect(decryptJson(other, sealed)).rejects.toBeDefined();
    const tampered = new Uint8Array(sealed.data.slice(0));
    tampered[0] = (tampered[0] ?? 0) ^ 1;
    await expect(decryptJson(key, { iv: sealed.iv, data: tampered.buffer })).rejects.toBeDefined();
  });

  it('derives non-extractable keys', async () => {
    const key = await deriveAesKey('1234', new Uint8Array(16), FAST);
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', key)).rejects.toBeDefined();
  });
});

describe('PIN verifiers', () => {
  it.each(['lock', 'encrypt'] as const)(
    'accepts the right PIN and rejects a wrong one (%s)',
    async (mode) => {
      const { pinLock, key } = await createPinLock('1234', mode, 60, FAST);
      expect(pinLock.iterations).toBe(FAST);
      expect(pinLock.mode).toBe(mode);
      expect(key === null).toBe(mode === 'lock');
      const ok = await unlockWithPin('1234', pinLock);
      expect(ok.ok).toBe(true);
      expect(await unlockWithPin('1235', pinLock)).toEqual({ ok: false });
      expect(await unlockWithPin('', pinLock)).toEqual({ ok: false });
    },
  );

  it('uses a fresh salt each time', async () => {
    const a = await createPinLock('1234', 'lock', 60, FAST);
    const b = await createPinLock('1234', 'lock', 60, FAST);
    expect(a.pinLock.salt).not.toBe(b.pinLock.salt);
    expect(base64ToBytes(a.pinLock.salt)).toHaveLength(16);
  });

  it('encrypt-mode unlock yields a key that opens data sealed at creation', async () => {
    const created = await createPinLock('2580', 'encrypt', 60, FAST);
    if (!created.key) throw new Error('missing key');
    const sealed = await encryptJson(created.key, { x: 1 });
    const unlocked = await unlockWithPin('2580', created.pinLock);
    if (!unlocked.ok || !unlocked.key) throw new Error('unlock failed');
    expect(await decryptJson(unlocked.key, sealed)).toEqual({ x: 1 });
  });
});

describe('constantTimeEqual', () => {
  it('compares contents and lengths', () => {
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
    expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
    expect(constantTimeEqual(new Uint8Array(), new Uint8Array())).toBe(true);
  });
});

describe('base64', () => {
  it('round-trips arbitrary bytes', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});

describe('pinDelayMs', () => {
  it('is free for the first four failures, then doubles up to 15 minutes', () => {
    expect([0, 1, 2, 3, 4].map(pinDelayMs)).toEqual([0, 0, 0, 0, 0]);
    expect(pinDelayMs(5)).toBe(30_000);
    expect(pinDelayMs(6)).toBe(60_000);
    expect(pinDelayMs(7)).toBe(120_000);
    expect(pinDelayMs(9)).toBe(480_000);
    expect(pinDelayMs(10)).toBe(900_000);
    expect(pinDelayMs(50)).toBe(900_000);
  });
});

describe('effectiveLockedUntil', () => {
  it('caps a stored deadline at what the failure count allows', () => {
    const now = 1_000_000;
    expect(effectiveLockedUntil(undefined, now)).toBe(0);
    expect(effectiveLockedUntil({ failures: 5, lockedUntil: now + 10_000 }, now)).toBe(
      now + 10_000,
    );
    expect(effectiveLockedUntil({ failures: 5, lockedUntil: now + 1e10 }, now)).toBe(now + 30_000);
    expect(effectiveLockedUntil({ failures: 3, lockedUntil: now + 1e10 }, now)).toBe(now);
  });
});
