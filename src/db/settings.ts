import { DEFAULT_SETTINGS, type Settings } from '../model/types';
import { SETTINGS_KEY, getDb } from './db';

export async function getSettings(): Promise<Settings> {
  const stored = await (await getDb()).get('settings', SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function putSettings(settings: Settings): Promise<void> {
  await (await getDb()).put('settings', settings, SETTINGS_KEY);
}

export async function clearSettings(): Promise<void> {
  await (await getDb()).delete('settings', SETTINGS_KEY);
}
