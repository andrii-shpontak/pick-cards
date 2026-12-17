import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const showToast = vi.hoisted(() => vi.fn());
vi.mock('../components/toastStore', () => ({ showToast, dismissAllToasts: vi.fn() }));
vi.mock('../crypto/constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../crypto/constants')>()),
  LOCK_ITERATIONS: 1000,
  ENCRYPT_ITERATIONS: 1000,
}));

import { decryptBackup } from '../backup/encrypted';
import { encryptBackup } from '../backup/encrypted';
import { exportToFile } from '../backup/exportFile';
import { buildBackup, parseBackup } from '../backup/format';
import { uk } from '../i18n/uk';
import { createPinLock } from '../crypto/pin';
import { activeKey, setSession } from '../crypto/session';
import { getAllCards, putCard } from '../db/cards';
import { getAllCovers, getCover, putCover } from '../db/covers';
import { closeDb, getDb } from '../db/db';
import { reencryptAll } from '../db/reencrypt';
import { getSettings } from '../db/settings';
import { makeCard } from '../test/factories';
import {
  changePin,
  disableEncryption,
  enableEncryption,
  removePin,
  setPin,
  unlockApp,
  verifyPin,
} from './pin';
import {
  addCard,
  exportBackup,
  getAppState,
  loadApp,
  lockNow,
  resetStore,
  startApp,
  applyPinLock,
  resumeIfUnprotected,
  updateSettings,
  importBackup,
  deleteAllData,
} from './store';

const NUMBER = '4820000000017';
const NAME = 'Секретна крамниця';
const NOTE = 'пін від подарункової 9876';
const COVER_TEXT = 'SECRET-COVER-BYTES';
const decoder = new TextDecoder();

async function dumpRaw(): Promise<string> {
  const db = await getDb();
  const parts: string[] = [];
  for (const name of ['cards', 'covers', 'settings'] as const) {
    const records = await db.getAll(name);
    parts.push(
      JSON.stringify(records, (_, value: unknown) => {
        if (value instanceof ArrayBuffer) return decoder.decode(value);
        if (ArrayBuffer.isView(value)) return decoder.decode(value);
        return value;
      }),
    );
  }
  return parts.join('\n');
}

beforeEach(async () => {
  await closeDb();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('pick-cards');
    req.onsuccess = () => resolve();
  });
  resetStore();
  showToast.mockClear();
  await loadApp();
  await putCover({
    id: 'c1',
    blob: new Blob([COVER_TEXT], { type: 'image/webp' }),
    original: new Blob(['ORIGINAL-' + COVER_TEXT], { type: 'image/jpeg' }),
  });
  await addCard({ name: NAME, number: NUMBER, format: 'ean13', color: '#112233', note: NOTE });
  await addCard({ name: 'Друга', number: '5550001', format: 'code128', color: '#445566' });
  const [first] = getAppState().cards;
  if (first) await putCard({ ...first, coverImageId: 'c1' });
  resetStore();
  await loadApp();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await closeDb();
});

async function restart(): Promise<void> {
  resetStore();
  await startApp();
}

describe('encrypted storage', () => {
  it('keeps no card data in plain text in any store once encryption is on', async () => {
    expect(await dumpRaw()).toContain(NUMBER);
    await setPin('1234');
    expect(await enableEncryption('1234')).toBe(true);
    const raw = await dumpRaw();
    for (const secret of [NUMBER, NAME, NOTE, '5550001', 'Друга', COVER_TEXT, '#112233']) {
      expect(raw).not.toContain(secret);
    }
    expect((await getSettings()).pinLock?.mode).toBe('encrypt');
  });

  it('round-trips through the repositories and across a restart', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    const before = getAppState().cards;
    await restart();
    expect(getAppState().status).toBe('locked');
    expect(getAppState().cards).toEqual([]);
    expect(await unlockApp('0000')).toEqual({ ok: false, reason: 'wrong' });
    expect(getAppState().status).toBe('locked');
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().status).toBe('ready');
    expect(getAppState().cards).toEqual(before);
    const cover = await getCover('c1');
    expect(await cover?.blob.text()).toBe(COVER_TEXT);
    expect(cover?.blob.type).toBe('image/webp');
    expect(await cover?.original?.text()).toBe('ORIGINAL-' + COVER_TEXT);
    expect(await getAllCovers()).toHaveLength(1);
  });

  it('writes made while unlocked are stored encrypted', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    await addCard({ name: 'Нова картка', number: '777888999', format: 'code39', color: '#000000' });
    const raw = await dumpRaw();
    expect(raw).not.toContain('777888999');
    expect(raw).not.toContain('Нова картка');
    expect((await getAllCards()).map((c) => c.number)).toContain('777888999');
  });

  it('refuses to write plain text while locked', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    await lockNow();
    expect(getAppState().status).toBe('locked');
    expect(() => activeKey()).toThrow();
    await expect(putCard(makeCard({ number: 'LEAK-123' }))).rejects.toThrow();
    expect(await dumpRaw()).not.toContain('LEAK-123');
  });

  it('changes the PIN by re-encrypting everything', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    const before = getAppState().cards;
    const oldSalt = (await getSettings()).pinLock?.salt;
    expect(await changePin('9999', '5678')).toBe(false);
    expect(await changePin('1234', '5678')).toBe(true);
    expect((await getSettings()).pinLock?.salt).not.toBe(oldSalt);
    await restart();
    expect(await unlockApp('1234')).toEqual({ ok: false, reason: 'wrong' });
    expect(await unlockApp('5678')).toEqual({ ok: true });
    expect(getAppState().cards).toEqual(before);
    expect(await dumpRaw()).not.toContain(NUMBER);
  });

  it('returns plain records when encryption is turned off', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    expect(await disableEncryption('0000')).toBe(false);
    expect(await disableEncryption('1234')).toBe(true);
    const db = await getDb();
    const records = await db.getAll('cards');
    expect(records.some((r) => 'iv' in r)).toBe(false);
    expect(records.map((r) => ('number' in r ? r.number : null)).sort()).toEqual([
      NUMBER,
      '5550001',
    ]);
    expect((await getSettings()).pinLock?.mode).toBe('lock');
    expect(await verifyPin('1234')).toMatchObject({ ok: true });
    expect(await (await getCover('c1'))?.blob.text()).toBe(COVER_TEXT);
  });

  it('removing the PIN while encrypted decrypts everything', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    expect(await removePin('1234')).toBe(true);
    expect(await dumpRaw()).toContain(NUMBER);
    expect((await getSettings()).pinLock).toBeNull();
    await restart();
    expect(getAppState().status).toBe('ready');
    expect(getAppState().cards).toHaveLength(2);
  });

  it('leaves the old state intact when re-encryption fails halfway', async () => {
    await setPin('1234');
    const settingsBefore = await getSettings();
    const rawBefore = await dumpRaw();
    const original = IDBObjectStore.prototype.put;
    let calls = 0;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<typeof original>
    ) {
      calls += 1;
      if (calls === 3) throw new Error('injected failure');
      return original.apply(this, args);
    });
    await expect(enableEncryption('1234')).rejects.toThrow('injected failure');
    vi.restoreAllMocks();

    expect(await dumpRaw()).toBe(rawBefore);
    expect(await getSettings()).toEqual(settingsBefore);
    expect(getAppState().settings.pinLock?.mode).toBe('lock');
    expect(await getAllCards()).toHaveLength(2);
    await restart();
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().cards).toHaveLength(2);
  });

  it('rolls back when decrypting with the wrong key', async () => {
    const good = await createPinLock('1234', 'encrypt', 60, 1000);
    const bad = await createPinLock('0000', 'encrypt', 60, 1000);
    setSession({ encrypted: true, key: good.key });
    await reencryptAll(null, good.key, await getSettings());
    const raw = await dumpRaw();
    await expect(reencryptAll(bad.key, null, await getSettings())).rejects.toBeDefined();
    expect(await dumpRaw()).toBe(raw);
  });
});

describe('lock mode and throttling', () => {
  it('locks and unlocks without touching stored data', async () => {
    await setPin('1234');
    const raw = await dumpRaw();
    await lockNow();
    expect(getAppState()).toMatchObject({ status: 'locked', cards: [] });
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().cards).toHaveLength(2);
    expect(await dumpRaw()).toContain(NUMBER);
    expect(raw).toContain(NUMBER);
  });

  it('throttles after five wrong PINs, persists it and resets on success', async () => {
    await setPin('1234');
    await restart();
    for (let i = 0; i < 5; i += 1) {
      expect(await unlockApp('0000')).toEqual({ ok: false, reason: 'wrong' });
    }
    const stored = (await getSettings()).pinThrottle;
    expect(stored?.failures).toBe(5);
    expect(stored?.lockedUntil).toBeGreaterThan(Date.now() + 25_000);
    await restart();
    expect(await unlockApp('1234')).toEqual({ ok: false, reason: 'throttled' });
    const past = { failures: 5, lockedUntil: Date.now() - 1 };
    const db = await getDb();
    await db.put('settings', { ...(await getSettings()), pinThrottle: past }, 'app');
    await restart();
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect((await getSettings()).pinThrottle).toBeUndefined();
  });
});

describe('encrypted backup', () => {
  it('round-trips and rejects a wrong PIN', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    const key = activeKey();
    const lock = getAppState().settings.pinLock;
    if (!key || !lock) throw new Error('encryption is not active');
    const plain = await exportBackup();
    const text = JSON.stringify(await encryptBackup(plain, key, lock));
    expect(text).not.toContain(NUMBER);
    expect(text).not.toContain('Секретна');

    const parsed = parseBackup(text);
    if (!parsed.ok || !('encrypted' in parsed)) throw new Error('envelope not recognised');
    expect(await decryptBackup(parsed.encrypted, '0000')).toEqual({
      ok: false,
      error: 'wrong-pin',
    });
    const result = await decryptBackup(parsed.encrypted, '1234');
    if (!result.ok) throw new Error('decrypt failed');
    expect(result.backup.cards).toEqual(plain.cards);
    expect(result.backup.covers).toEqual(plain.covers);
  });
});

// Runs `hook` once, from inside the mode switch (at its first card encryption), and holds the
// switch for a moment so that anything the hook queues is registered behind it.
function hookIntoSwitch(hook: () => void, method: 'encrypt' | 'decrypt' = 'encrypt'): void {
  const real = crypto.subtle[method].bind(crypto.subtle);
  let calls = 0;
  vi.spyOn(crypto.subtle, method).mockImplementation(
    async (...args: Parameters<SubtleCrypto['encrypt']>) => {
      calls += 1;
      if (calls === 2) {
        hook();
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return real(...args);
    },
  );
}

describe('mode switch ordering', () => {
  it('keeps the new PIN lock when a settings change and an import are queued during the switch', async () => {
    await setPin('1234');
    const queued: Promise<unknown>[] = [];
    const incoming = buildBackup([makeCard({ id: 'in', number: 'IMPORTED-77', order: 9 })], []);
    hookIntoSwitch(() => {
      queued.push(updateSettings({ theme: 'dark' }), importBackup(incoming, 'merge'));
    });
    expect(await enableEncryption('1234')).toBe(true);
    await Promise.all(queued);
    vi.restoreAllMocks();

    const stored = await getSettings();
    expect(stored.pinLock?.mode).toBe('encrypt');
    expect(stored.theme).toBe('dark');
    expect(getAppState().settings.pinLock?.salt).toBe(stored.pinLock?.salt);
    const raw = await dumpRaw();
    expect(raw).not.toContain('IMPORTED-77');
    expect(raw).not.toContain(NUMBER);
    expect((await getAllCards()).map((c) => c.number)).toContain('IMPORTED-77');
    await restart();
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().cards.map((c) => c.number)).toContain('IMPORTED-77');
  });

  it('drops the key after a lock requested during the switch', async () => {
    await setPin('1234');
    let locking: Promise<void> = Promise.resolve();
    hookIntoSwitch(() => {
      locking = lockNow();
    });
    await enableEncryption('1234');
    await locking;
    vi.restoreAllMocks();
    expect(getAppState().status).toBe('locked');
    expect(() => activeKey()).toThrow();
    expect(getAppState().cards).toEqual([]);
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().cards).toHaveLength(2);
  });

  it('returns to the app when the PIN was removed while locking', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    let locking: Promise<void> = Promise.resolve();
    hookIntoSwitch(() => {
      locking = lockNow();
    }, 'decrypt');
    await removePin('1234');
    await locking;
    vi.restoreAllMocks();
    expect(getAppState().status).toBe('locked');
    await resumeIfUnprotected();
    expect(getAppState().status).toBe('ready');
    expect(getAppState().settings.pinLock).toBeNull();
    expect(getAppState().cards).toHaveLength(2);
  });
});

describe('lock requested before the switch is queued', () => {
  it('keeps the key out of a locked session', async () => {
    await setPin('1234');
    const enabling = enableEncryption('1234');
    await lockNow();
    expect(await enabling).toBe(true);
    expect(getAppState().status).toBe('locked');
    expect(() => activeKey()).toThrow();
    expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().cards).toHaveLength(2);
  });

  it('recovers when the PIN is removed while locked', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    const removing = removePin('1234');
    await lockNow();
    expect(await removing).toBe(true);
    expect(getAppState().status).toBe('locked');
    expect(getAppState().settings.pinLock).toBeNull();
    await resumeIfUnprotected();
    expect(getAppState().status).toBe('ready');
    expect(getAppState().cards).toHaveLength(2);
  });

  it('removing a lock-mode PIN while locked also recovers', async () => {
    await setPin('1234');
    const removing = removePin('1234');
    await lockNow();
    await removing;
    await resumeIfUnprotected();
    expect(getAppState().status).toBe('ready');
  });
});

describe('unlock during a switch', () => {
  it('rejects the old PIN once the change has finished', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    let unlocking: Promise<unknown> = Promise.resolve();
    hookIntoSwitch(() => {
      void lockNow();
      unlocking = unlockApp('1234');
    });
    expect(await changePin('1234', '5678')).toBe(true);
    await unlocking;
    vi.restoreAllMocks();
    expect(getAppState().status).toBe('locked');
    expect(await unlockApp('5678')).toEqual({ ok: true });
    expect(getAppState().cards).toHaveLength(2);
  });
});

describe('lock and unlock interleaved with disabling encryption', () => {
  async function expectReadableAfterRestart(): Promise<void> {
    await restart();
    if (getAppState().status === 'locked') expect(await unlockApp('1234')).toEqual({ ok: true });
    expect(getAppState().status).toBe('ready');
    expect(
      getAppState()
        .cards.map((c) => c.number)
        .sort(),
    ).toEqual([NUMBER, '5550001']);
  }

  it.each(['disableEncryption', 'removePin'] as const)(
    '%s: lock and unlock right after submitting',
    async (operation) => {
      await setPin('1234');
      await enableEncryption('1234');
      const running =
        operation === 'disableEncryption' ? disableEncryption('1234') : removePin('1234');
      await lockNow();
      const unlocking = unlockApp('1234');
      expect(await running).toBe(true);
      await unlocking;
      await resumeIfUnprotected();
      await expectReadableAfterRestart();
    },
  );

  it('lock and unlock from inside the switch', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    let unlocking: Promise<unknown> = Promise.resolve();
    hookIntoSwitch(() => {
      void lockNow();
      unlocking = unlockApp('1234');
    }, 'decrypt');
    expect(await disableEncryption('1234')).toBe(true);
    await unlocking;
    vi.restoreAllMocks();
    await expectReadableAfterRestart();
  });

  it('refuses a key derived against a verifier that was replaced meanwhile', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    await lockNow();
    const stale = getAppState().settings.pinLock;
    if (!stale) throw new Error('no lock');
    const real = crypto.subtle.deriveKey.bind(crypto.subtle);
    vi.spyOn(crypto.subtle, 'deriveKey').mockImplementation(
      async (...args: Parameters<SubtleCrypto['deriveKey']>) => {
        applyPinLock({ ...stale, verifier: 'replaced' });
        return real(...args);
      },
    );
    expect(await unlockApp('1234')).toEqual({ ok: false, reason: 'wrong' });
    vi.restoreAllMocks();
    expect(getAppState().settings.pinThrottle).toBeUndefined();
    expect(getAppState().status).toBe('locked');
    expect(() => activeKey()).toThrow();
  });

  it('only self-heals when the stored mode is encrypt', async () => {
    await setPin('1234');
    const { key } = await createPinLock('1234', 'encrypt', 60, 1000);
    setSession({ encrypted: true, key });
    await loadApp();
    expect(await dumpRaw()).toContain(NUMBER);
  });
});

describe('integrity', () => {
  it('re-encrypts stray plaintext records on load and warns without card data', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await (await getDb()).put('cards', makeCard({ id: 'stray', number: 'STRAY-555' }));
    await loadApp();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('STRAY-555');
    expect(await dumpRaw()).not.toContain('STRAY-555');
    expect(getAppState().cards.map((c) => c.number)).toContain('STRAY-555');
  });

  it('refuses to export in plain text when the key is missing', async () => {
    await setPin('1234');
    await enableEncryption('1234');
    setSession({ encrypted: false, key: null });
    const share = vi.fn();
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { canShare: () => true, share, languages: ['uk-UA'] },
    });
    await exportToFile();
    expect(share).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(uk.backup.exportFailed);
  });

  it('delete-all is atomic', async () => {
    await setPin('1234');
    const rawBefore = await dumpRaw();
    const original = IDBObjectStore.prototype.clear;
    let calls = 0;
    vi.spyOn(IDBObjectStore.prototype, 'clear').mockImplementation(function (this: IDBObjectStore) {
      calls += 1;
      if (calls === 2) throw new Error('injected failure');
      return original.call(this);
    });
    await expect(deleteAllData()).rejects.toThrow('injected failure');
    vi.restoreAllMocks();
    expect(await dumpRaw()).toBe(rawBefore);
    expect(getAppState().settings.pinLock?.mode).toBe('lock');
  });

  it('a clock set backwards does not extend the throttle', async () => {
    await setPin('1234');
    await restart();
    const db = await getDb();
    const settings = await getSettings();
    const farFuture = Date.now() + 10 * 24 * 3600 * 1000;
    await db.put(
      'settings',
      { ...settings, pinThrottle: { failures: 5, lockedUntil: farFuture } },
      'app',
    );
    await restart();
    expect(getAppState().settings.pinThrottle?.lockedUntil).toBeLessThanOrEqual(
      Date.now() + 30_000,
    );
    expect(await unlockApp('1234')).toEqual({ ok: false, reason: 'throttled' });
    const spy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    expect(await unlockApp('1234')).toEqual({ ok: true });
    spy.mockRestore();
  });
});
