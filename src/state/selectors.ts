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

export function reorderGroup(
  cards: readonly Card[],
  groupIds: readonly string[],
  fromIndex: number,
  toIndex: number,
): Card[] {
  const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < groupIds.length;
  if (fromIndex === toIndex || !inRange(fromIndex) || !inRange(toIndex)) return [];
  const byId = new Map(cards.map((card) => [card.id, card]));
  const group = groupIds.flatMap((id) => byId.get(id) ?? []);
  if (group.length !== groupIds.length) return [];
  // The group keeps its own set of order values, so cards outside it never move.
  const slots = group.map((card) => card.order).sort((a, b) => a - b);
  const sequence = [...group];
  const moved = sequence.splice(fromIndex, 1);
  sequence.splice(toIndex, 0, ...moved);
  return sequence.flatMap((card, index) => {
    const order = slots[index];
    return order === undefined || card.order === order ? [] : [{ ...card, order }];
  });
}
