import { describe, expect, it } from 'vitest';
import { intlLocale, resolveLanguage } from './locale';

describe('resolveLanguage', () => {
  it('lets an explicit setting win over the browser', () => {
    expect(resolveLanguage('uk', ['en-US'])).toBe('uk');
    expect(resolveLanguage('en', ['uk-UA'])).toBe('en');
    expect(resolveLanguage('en', [])).toBe('en');
  });

  it.each([[['uk-UA']], [['uk']], [['en-US', 'uk']], [['de', 'UK-ua']]])(
    'picks Ukrainian automatically for %j',
    (languages) => {
      expect(resolveLanguage('auto', languages)).toBe('uk');
    },
  );

  it.each([[['ru-RU']], [['ru', 'en']], [['de']], [['en-US']], [[]]])(
    'picks English automatically for %j',
    (languages) => {
      expect(resolveLanguage('auto', languages)).toBe('en');
    },
  );
});

describe('intlLocale', () => {
  it('maps languages to Intl locales', () => {
    expect(intlLocale('uk')).toBe('uk-UA');
    expect(intlLocale('en')).toBe('en-GB');
  });
});
