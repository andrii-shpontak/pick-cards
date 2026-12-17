import { normalizeForSearch } from '../data/stores';
import type { Card } from '../model/types';

export const MAX_TILES = 4;

export function sortByOrder(cards: readonly Card[]): Card[] {
  return [...cards].sort((a, b) => a.order - b.order);
}

export function splitFavorites(
  cards: readonly Card[],
  max = MAX_TILES,
): { tiles: Card[]; rest: Card[] } {
  const sorted = sortByOrder(cards);
  const favorites = sorted.filter((card) => card.favorite);
  const others = sorted.filter((card) => !card.favorite);
  return { tiles: favorites.slice(0, max), rest: [...favorites.slice(max), ...others] };
}

const stripSpaces = (value: string): string => value.replace(/\s+/g, '');

export function filterCards(cards: readonly Card[], query: string): Card[] {
  const text = query.trim().toLowerCase();
  if (!text) return [...cards];
  const compact = stripSpaces(text);
  const folded = normalizeForSearch(text);
  return cards.filter(
    (card) =>
      card.name.toLowerCase().includes(text) ||
      normalizeForSearch(card.name).includes(folded) ||
      stripSpaces(card.number).toLowerCase().includes(compact) ||
      (card.displayNumber !== undefined &&
        stripSpaces(card.displayNumber).toLowerCase().includes(compact)),
  );
}

export function lastDigits(card: Card): string {
  return stripSpaces(card.displayNumber ?? card.number).slice(-4);
}

export function reorderGroup(
  cards: readonly Card[],
  groupIds: readonly string[],
  fromIndex: number,
  toIndex: number,
): Card[] {
  const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < groupIds.length;
  if (fromIndex === toIndex || !inRange(fromIndex) || !inRange(toIndex)) return [];
  const { tiles, rest } = splitFavorites(cards);
  const sequence = [...tiles, ...rest];
  const start = sequence.findIndex((card) => card.id === groupIds[0]);
  const group = sequence.slice(start, start + groupIds.length);
  if (start < 0 || group.some((card, i) => card.id !== groupIds[i])) return [];
  const moved = group.splice(fromIndex, 1);
  group.splice(toIndex, 0, ...moved);
  // A favorite behind a non-favorite would snap back on the next split, changing the tiles.
  if (group.some((card, i) => i > 0 && card.favorite && !(group[i - 1]?.favorite ?? true)))
    return [];
  sequence.splice(start, group.length, ...group);
  // Renumbering the whole visible sequence keeps order values consistent with what is shown.
  return sequence.flatMap((card, order) => (card.order === order ? [] : [{ ...card, order }]));
}
