import type { Language } from '../i18n/locale';

export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(n));
  const lastTwo = abs % 100;
  const last = abs % 10;
  if (last === 1 && lastTwo !== 11) return one;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

export function pluralFor(
  language: Language,
  n: number,
  one: string,
  few: string,
  many: string,
): string {
  if (language === 'uk') return plural(n, one, few, many);
  return Math.abs(n) === 1 ? one : many;
}
