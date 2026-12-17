import { describe, expect, it } from 'vitest';
import { STORE_NAMES, normalizeForSearch, suggestStores } from './stores';

describe('suggestStores', () => {
  it('matches latin input to cyrillic and latin names', () => {
    expect(suggestStores('spar')).toContain('SPAR');
    expect(suggestStores('atb')[0]).toBe('АТБ');
    expect(suggestStores('silpo')[0]).toBe('Сільпо');
    expect(suggestStores('eva')[0]).toBe('EVA');
  });

  it('matches cyrillic input to latin names', () => {
    expect(suggestStores('окко')[0]).toBe('OKKO');
    expect(suggestStores('спар')[0]).toBe('SPAR');
  });

  it('is case-insensitive', () => {
    expect(suggestStores('СІЛЬПО')[0]).toBe('Сільпо');
    expect(suggestStores('Wog')[0]).toBe('WOG');
  });

  it('ranks word starts before substrings', () => {
    const result = suggestStores('ka', 6, ['Kashalot', 'Moka', 'Taka', 'Big Kare']);
    expect(result).toEqual(['Kashalot', 'Big Kare', 'Moka', 'Taka']);
  });

  it('matches the start of any word', () => {
    expect(suggestStores('kray')).toContain('Наш Край');
    expect(suggestStores('dobr')).toContain('Аптека Доброго Дня');
  });

  it('limits results and ignores empty queries', () => {
    expect(suggestStores('a', 3)).toHaveLength(3);
    expect(suggestStores('   ')).toEqual([]);
    expect(suggestStores('zzzzzz')).toEqual([]);
  });

  it('ignores apostrophes', () => {
    expect(suggestStores('bazhayemo zdorovya')).toEqual(["Бажаємо здоров'я"]);
  });

  it('contains the mandatory names', () => {
    for (const name of ['АТБ', 'SPAR', 'Копійочка', 'Аврора', 'Рукавичка', 'Амбар']) {
      expect(STORE_NAMES).toContain(name);
    }
  });
});

describe('normalizeForSearch', () => {
  it('transliterates ukrainian letters', () => {
    expect(normalizeForSearch('Щука Їжак')).toBe('shchuka yizhak');
  });
});
