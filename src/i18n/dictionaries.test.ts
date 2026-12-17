import { describe, expect, it } from 'vitest';
import { en } from './en';
import { uk } from './uk';

function leaves(value: unknown, path = ''): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof value === 'string') {
    result.set(path, value);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => {
      for (const [key, text] of leaves(item, `${path}[${index}]`)) result.set(key, text);
    });
  } else if (typeof value === 'object' && value !== null) {
    for (const [name, child] of Object.entries(value)) {
      for (const [key, text] of leaves(child, path ? `${path}.${name}` : name)) {
        result.set(key, text);
      }
    }
  }
  return result;
}

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort();

const ukLeaves = leaves(uk);
const enLeaves = leaves(en);

describe('dictionaries', () => {
  it('have the same keys', () => {
    const ukKeys = [...ukLeaves.keys()].filter((key) => !key.startsWith('app.wordmark'));
    const enKeys = [...enLeaves.keys()].filter((key) => !key.startsWith('app.wordmark'));
    expect(enKeys).toEqual(ukKeys);
    expect(en.app.wordmark).toHaveLength(3);
    expect(uk.app.wordmark).toHaveLength(3);
  });

  it.each([
    ['uk', ukLeaves],
    ['en', enLeaves],
  ] as const)('%s has no empty strings', (_, entries) => {
    for (const [key, text] of entries) expect(text.trim(), key).not.toBe('');
  });

  it('keep the same placeholders per key', () => {
    for (const [key, text] of ukLeaves) {
      expect(placeholders(enLeaves.get(key) ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('keep the English intro lists as long as the Ukrainian ones', () => {
    expect(en.intro.install.paragraphs).toHaveLength(uk.intro.install.paragraphs.length);
    expect(en.intro.install.perks).toHaveLength(uk.intro.install.perks.length);
    expect(en.disclaimer.paragraphs).toHaveLength(uk.disclaimer.paragraphs.length);
  });

  it('write the language names in their own language in both dictionaries', () => {
    for (const messages of [uk, en]) {
      expect(messages.settings.languageUk).toBe('Українська');
      expect(messages.settings.languageEn).toBe('English');
    }
  });
});
