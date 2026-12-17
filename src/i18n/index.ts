import { useSyncExternalStore } from 'react';
import { getAppState, subscribeAppState } from '../state/store';
import { en } from './en';
import { resolveLanguage, type Language } from './locale';
import type { Messages } from './types';
import { uk } from './uk';

export { intlLocale, resolveLanguage } from './locale';
export type { Language, LanguageSetting } from './locale';
export type { Messages } from './types';

const MESSAGES: Record<Language, Messages> = { uk, en };

function browserLanguages(): readonly string[] {
  return typeof navigator === 'undefined' ? [] : navigator.languages;
}

export function getLanguage(): Language {
  const { status, settings } = getAppState();
  // Settings are only trustworthy once they were read from storage.
  const setting =
    status === 'ready' || status === 'locked' ? (settings.language ?? 'auto') : 'auto';
  return resolveLanguage(setting, browserLanguages());
}

export function getT(): Messages {
  return MESSAGES[getLanguage()];
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribeAppState, getLanguage);
}

export function useT(): Messages {
  return MESSAGES[useLanguage()];
}
