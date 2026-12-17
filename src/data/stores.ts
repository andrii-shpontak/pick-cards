export const STORE_NAMES: readonly string[] = [
  'АТБ',
  'SPAR',
  'Копійочка',
  'Аврора',
  'Рукавичка',
  'Амбар',
  'Сільпо',
  'Новус',
  'Varus',
  'Metro',
  'Ашан',
  'Фора',
  'Фуршет',
  'Велмарт',
  'Таврія В',
  'Наш Край',
  'Близенько',
  'Епіцентр',
  'Нова Лінія',
  'Комфі',
  'Фокстрот',
  'Алло',
  'Watsons',
  'EVA',
  'Prostor',
  'Аптека Доброго Дня',
  'Подорожник',
  'АНЦ',
  'Аптека 9-1-1',
  "Бажаємо здоров'я",
  'OKKO',
  'WOG',
  'UPG',
  'SOCAR',
  'Brocard',
  'Sinsay',
  'Кашалот',
  'Мастер Зоо',
];

const TRANSLIT: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ю: 'yu',
  я: 'ya',
};

export function normalizeForSearch(text: string): string {
  let result = '';
  for (const ch of text.toLowerCase()) {
    if (ch === "'" || ch === '’' || ch === 'ʼ' || ch === 'ь') continue;
    result += TRANSLIT[ch] ?? ch;
  }
  return result;
}

export function suggestStores(
  query: string,
  limit = 6,
  names: readonly string[] = STORE_NAMES,
): string[] {
  const q = normalizeForSearch(query.trim());
  if (!q) return [];
  const wordStart: string[] = [];
  const substring: string[] = [];
  for (const name of names) {
    const normalized = normalizeForSearch(name);
    const words = normalized.split(/[^a-z0-9]+/).filter(Boolean);
    if (words.some((word) => word.startsWith(q))) wordStart.push(name);
    else if (normalized.includes(q)) substring.push(name);
  }
  return [...wordStart, ...substring].slice(0, limit);
}
