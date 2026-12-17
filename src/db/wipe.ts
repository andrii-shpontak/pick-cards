import { writeAtomically } from './atomic';

export async function wipeAll(): Promise<void> {
  await writeAtomically(['cards', 'covers', 'settings'], (tx, track) => {
    for (const name of ['cards', 'covers', 'settings'] as const)
      track(tx.objectStore(name).clear());
  });
}
