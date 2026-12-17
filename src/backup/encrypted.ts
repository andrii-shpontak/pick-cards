import { decryptJson, encryptJson } from '../crypto/aes';
import { base64ToBytes, bytesToBase64 } from '../crypto/bytes';
import { deriveAesKey } from '../crypto/pin';
import { isObject } from '../lib/validate';
import type { PinLock } from '../model/types';
import {
  BACKUP_APP,
  BACKUP_KDF_NAME,
  BACKUP_VERSION,
  parsePayload,
  type Backup,
  type EncryptedBackup,
} from './format';

export async function encryptBackup(
  backup: Backup,
  key: CryptoKey,
  lock: Pick<PinLock, 'salt' | 'iterations'>,
): Promise<EncryptedBackup> {
  const sealed = await encryptJson(key, { cards: backup.cards, covers: backup.covers });
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: backup.exportedAt,
    encrypted: true,
    kdf: { name: BACKUP_KDF_NAME, salt: lock.salt, iterations: lock.iterations },
    iv: bytesToBase64(sealed.iv),
    data: bytesToBase64(new Uint8Array(sealed.data)),
  };
}

export type DecryptBackupResult =
  { ok: true; backup: Backup } | { ok: false; error: 'wrong-pin' | 'invalid' };

export async function decryptBackup(
  envelope: EncryptedBackup,
  pin: string,
): Promise<DecryptBackupResult> {
  const key = await deriveAesKey(pin, base64ToBytes(envelope.kdf.salt), envelope.kdf.iterations);
  let payload: unknown;
  try {
    payload = await decryptJson(key, {
      iv: base64ToBytes(envelope.iv),
      data: base64ToBytes(envelope.data).buffer,
    });
  } catch {
    return { ok: false, error: 'wrong-pin' };
  }
  if (!isObject(payload)) return { ok: false, error: 'invalid' };
  const backup = parsePayload(payload.cards, payload.covers, envelope.exportedAt);
  return backup ? { ok: true, backup } : { ok: false, error: 'invalid' };
}
