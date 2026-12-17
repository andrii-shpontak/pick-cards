import { requestPersist, type PersistResult } from '../lib/storage';
import { updateSettings } from './store';

export async function requestPersistentStorage(): Promise<PersistResult> {
  const result = await requestPersist();
  if (result !== 'unsupported')
    await updateSettings({ persistentStorageGranted: result === 'granted' });
  return result;
}
