import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Card, CoverImage, Settings } from '../model/types';
import type { EncryptedCard, EncryptedCover } from './encrypted';

export const DB_NAME = 'pick-cards';
export const DB_VERSION = 1;
export const SETTINGS_KEY = 'app';

export interface PickCardsDB extends DBSchema {
  cards: { key: string; value: Card | EncryptedCard };
  covers: { key: string; value: CoverImage | EncryptedCover };
  settings: { key: string; value: Settings };
}

export type Db = IDBPDatabase<PickCardsDB>;

let connection: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  connection ??= openDB<PickCardsDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('cards', { keyPath: 'id' });
        db.createObjectStore('covers', { keyPath: 'id' });
        db.createObjectStore('settings');
      }
    },
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

export async function closeDb(): Promise<void> {
  if (!connection) return;
  const pending = connection;
  connection = null;
  (await pending).close();
}
