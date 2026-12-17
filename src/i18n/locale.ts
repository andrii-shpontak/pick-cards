export type Language = 'uk' | 'en';
export type LanguageSetting = 'auto' | Language;

function primarySubtag(tag: string): string {
  return tag.split('-')[0]?.toLowerCase() ?? '';
}

// Russian is deliberately not a target: browsers that prefer it fall back to English.
export function resolveLanguage(
  setting: LanguageSetting,
  browserLanguages: readonly string[],
): Language {
  if (setting !== 'auto') return setting;
  return browserLanguages.some((tag) => primarySubtag(tag) === 'uk') ? 'uk' : 'en';
}

export function intlLocale(language: Language): string {
  return language === 'uk' ? 'uk-UA' : 'en-GB';
}
