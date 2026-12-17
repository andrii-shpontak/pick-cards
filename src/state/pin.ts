import {
  createPinLock,
  effectiveLockedUntil,
  pinDelayMs,
  unlockWithPin,
  type UnlockResult,
} from '../crypto/pin';
import { setSession } from '../crypto/session';
import { reencryptAll } from '../db/reencrypt';
import type { PinLock, Settings } from '../model/types';
import {
  applyPinLock,
  getAppState,
  loadApp,
  resumeIfUnprotected,
  serialize,
  updateSettings,
  writeSettingsNow,
} from './store';

export type UnlockOutcome = { ok: true } | { ok: false; reason: 'throttled' | 'wrong' };

function requireLock(): { lock: PinLock; settings: Settings } {
  const { settings } = getAppState();
  if (!settings.pinLock) throw new Error('No PIN is set');
  return { lock: settings.pinLock, settings };
}

export async function unlockApp(pin: string): Promise<UnlockOutcome> {
  // Let a running mode switch finish so the verifier below is the current one.
  await serialize(async () => undefined);
  if (!getAppState().settings.pinLock) {
    await resumeIfUnprotected();
    return { ok: true };
  }
  const { lock, settings } = requireLock();
  const now = Date.now();
  if (effectiveLockedUntil(settings.pinThrottle, now) > now)
    return { ok: false, reason: 'throttled' };
  const result = await unlockWithPin(pin, lock);
  if (!result.ok) {
    const failures = (settings.pinThrottle?.failures ?? 0) + 1;
    const delay = pinDelayMs(failures);
    await updateSettings({
      pinThrottle: { failures, lockedUntil: delay > 0 ? Date.now() + delay : 0 },
    });
    return { ok: false, reason: 'wrong' };
  }
  // A mode switch that committed while the key was being derived makes this key meaningless.
  if (getAppState().settings.pinLock?.verifier !== lock.verifier)
    return { ok: false, reason: 'wrong' };
  setSession({ encrypted: lock.mode === 'encrypt', key: result.key });
  await updateSettings({ pinThrottle: undefined });
  await loadApp();
  return { ok: true };
}

export async function verifyPin(pin: string): Promise<UnlockResult> {
  return unlockWithPin(pin, requireLock().lock);
}

export async function setPin(pin: string): Promise<void> {
  const { pinLock } = await createPinLock(pin, 'lock');
  await updateSettings({ pinLock });
}

// Every operation below runs as one queued task, PIN verification and key derivation included,
// so unlocking and locking always see it either not started or finished. The settings record is
// rebuilt from the state at execution time.
async function switchStorage(
  oldKey: CryptoKey | null,
  newKey: CryptoKey | null,
  pinLock: PinLock | null,
): Promise<void> {
  const next: Settings = { ...getAppState().settings, pinLock };
  delete next.pinThrottle;
  await reencryptAll(oldKey, newKey, next);
  // Locked meanwhile: the lock screen must not hold a key.
  const unlocked = getAppState().status === 'ready';
  setSession({ encrypted: pinLock?.mode === 'encrypt', key: unlocked ? newKey : null });
  applyPinLock(pinLock);
}

export function changePin(currentPin: string, newPin: string): Promise<boolean> {
  return serialize(async () => {
    const { lock } = requireLock();
    const verified = await unlockWithPin(currentPin, lock);
    if (!verified.ok) return false;
    const created = await createPinLock(newPin, lock.mode, lock.autoLockSeconds);
    if (lock.mode === 'lock') await writeSettingsNow({ pinLock: created.pinLock });
    else await switchStorage(verified.key, created.key, created.pinLock);
    return true;
  });
}

export function removePin(currentPin: string): Promise<boolean> {
  return serialize(async () => {
    const { lock } = requireLock();
    const verified = await unlockWithPin(currentPin, lock);
    if (!verified.ok) return false;
    if (lock.mode === 'lock') await writeSettingsNow({ pinLock: null, pinThrottle: undefined });
    else await switchStorage(verified.key, null, null);
    return true;
  });
}

export function enableEncryption(currentPin: string): Promise<boolean> {
  return serialize(async () => {
    const { lock } = requireLock();
    const verified = await unlockWithPin(currentPin, lock);
    if (!verified.ok) return false;
    const created = await createPinLock(currentPin, 'encrypt', lock.autoLockSeconds);
    await switchStorage(null, created.key, created.pinLock);
    return true;
  });
}

export function disableEncryption(currentPin: string): Promise<boolean> {
  return serialize(async () => {
    const { lock } = requireLock();
    const verified = await unlockWithPin(currentPin, lock);
    if (!verified.ok) return false;
    const created = await createPinLock(currentPin, 'lock', lock.autoLockSeconds);
    await switchStorage(verified.key, null, created.pinLock);
    return true;
  });
}

export async function setAutoLockSeconds(autoLockSeconds: number): Promise<void> {
  const { lock } = requireLock();
  await updateSettings({ pinLock: { ...lock, autoLockSeconds } });
}
