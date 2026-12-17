import type { LanguageSetting } from '../i18n/locale';

export type BarcodeFormat =
  | 'ean13'
  | 'ean8'
  | 'upca'
  | 'upce'
  | 'code128'
  | 'code39'
  | 'code93'
  | 'codabar'
  | 'itf'
  | 'qrcode'
  | 'pdf417'
  | 'aztec'
  | 'datamatrix'
  | 'none';

export interface Card {
  id: string;
  name: string;
  number: string;
  displayNumber?: string;
  format: BarcodeFormat;
  color: string;
  coverImageId?: string;
  note?: string;
  favorite: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
  lastUsedAt?: number;
}

export interface CoverImage {
  id: string;
  blob: Blob;
  original?: Blob;
}

export type ThemeSetting = 'system' | 'light' | 'dark';

export interface PinLock {
  mode: 'lock' | 'encrypt';
  salt: string;
  verifier: string;
  iterations: number;
  autoLockSeconds: number;
}

export interface PinThrottle {
  failures: number;
  lockedUntil: number;
}

export interface Settings {
  theme: ThemeSetting;
  language?: LanguageSetting;
  onboardingDone: boolean;
  pinLock: PinLock | null;
  pinThrottle?: PinThrottle;
  persistentStorageGranted?: boolean;
  lastBackupAt?: number;
  recentColors?: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  onboardingDone: false,
  pinLock: null,
  recentColors: [],
};
