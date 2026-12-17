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
  return cards.filter(
    (card) =>
      card.name.toLowerCase().includes(text) ||
      stripSpaces(card.number).toLowerCase().includes(compact) ||
      (card.displayNumber !== undefined &&
        stripSpaces(card.displayNumber).toLowerCase().includes(compact)),
  );
}

export function lastDigits(card: Card): string {
  return stripSpaces(card.displayNumber ?? card.number).slice(-4);
}
