import type { IDBPTransaction, StoreNames } from 'idb';
import { getDb, type PickCardsDB } from './db';

type Store = StoreNames<PickCardsDB>;
type Track = (request: Promise<unknown>) => void;

// Callers must finish all async work (encryption) first: awaiting anything but IndexedDB requests
// would auto-commit the transaction. put() throws synchronously on an invalid key, before the
// transaction can abort itself, so abort by hand; failures are reported once, through the rethrown
// error, which is why each tracked request's own rejection is ignored.
export async function writeAtomically<S extends Store>(
  stores: S[],
  issue: (tx: IDBPTransaction<PickCardsDB, S[], 'readwrite'>, track: Track) => void,
): Promise<void> {
  const tx = (await getDb()).transaction(stores, 'readwrite');
  tx.done.catch(() => undefined);
  try {
    issue(tx, (request) => {
      request.catch(() => undefined);
    });
    await tx.done;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // Already aborted.
    }
    throw error;
  }
}
