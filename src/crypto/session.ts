let encrypted = false;
let key: CryptoKey | null = null;

export function setSession(next: { encrypted: boolean; key: CryptoKey | null }): void {
  encrypted = next.encrypted;
  key = next.key;
}

export function clearSessionKey(): void {
  key = null;
}

// Throws instead of returning null while locked: a write must never fall back to plaintext.
export function activeKey(): CryptoKey | null {
  if (encrypted && !key) throw new Error('Storage is locked');
  return key;
}

export function isEncryptedSession(): boolean {
  return encrypted;
}
