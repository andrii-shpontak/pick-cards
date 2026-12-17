import { describe, expect, it } from 'vitest';
import type { Card } from '../model/types';
import { makeCard } from '../test/factories';
import { filterCards, lastDigits, reorderGroup, splitFavorites } from './selectors';

const fav = (n: number) =>
  Array.from({ length: n }, (_, i) => makeCard({ id: `f${i}`, favorite: true, order: i }));
const plain = (n: number) =>
  Array.from({ length: n }, (_, i) => makeCard({ id: `p${i}`, order: 100 + i }));
const ids = (cards: { id: string }[]) => cards.map((c) => c.id);

describe('splitFavorites', () => {
  it.each([0, 3, 4])('with %i favorites all go to tiles', (n) => {
    const { tiles, rest } = splitFavorites([...plain(2), ...fav(n)]);
    expect(tiles).toHaveLength(n);
    expect(ids(rest)).toEqual(['p0', 'p1']);
  });

  it('with 6 favorites overflow leads the rest', () => {
    const { tiles, rest } = splitFavorites([...plain(2), ...fav(6)]);
    expect(ids(tiles)).toEqual(['f0', 'f1', 'f2', 'f3']);
    expect(ids(rest)).toEqual(['f4', 'f5', 'p0', 'p1']);
  });
});

describe('filterCards', () => {
  const cards = [
    makeCard({ id: 'a', name: 'АТБ', number: '1234 5678' }),
    makeCard({ id: 'b', name: 'SPAR', number: '9999', displayNumber: '9 999' }),
  ];

  it('matches name case-insensitively', () => {
    expect(ids(filterCards(cards, 'атб'))).toEqual(['a']);
    expect(ids(filterCards(cards, 'spar'))).toEqual(['b']);
  });

  it('matches across Latin and Cyrillic', () => {
    expect(ids(filterCards(cards, 'atb'))).toEqual(['a']);
    expect(ids(filterCards(cards, 'СПАР'))).toEqual(['b']);
  });

  it('matches digits ignoring spaces', () => {
    expect(ids(filterCards(cards, '34 56'))).toEqual(['a']);
    expect(ids(filterCards(cards, '99 99'))).toEqual(['b']);
  });

  it('empty query returns everything', () => {
    expect(filterCards(cards, '  ')).toHaveLength(2);
  });
});

describe('lastDigits', () => {
  it('uses displayNumber over number and strips spaces', () => {
    expect(lastDigits(makeCard({ number: '1234567', displayNumber: '12 34 56 78' }))).toBe('5678');
    expect(lastDigits(makeCard({ number: '12 3' }))).toBe('123');
  });
});

describe('reorderGroup', () => {
  const apply = (cards: Card[], changed: Card[]): Card[] =>
    cards.map((card) => changed.find((c) => c.id === card.id) ?? card);

  it('moves a tile and leaves the list untouched', () => {
    const cards = [...fav(6), ...plain(2)];
    const { tiles } = splitFavorites(cards);
    const changed = reorderGroup(cards, ids(tiles), 0, 2);
    const next = splitFavorites(apply(cards, changed));
    expect(ids(next.tiles)).toEqual(['f1', 'f2', 'f0', 'f3']);
    expect(ids(next.rest)).toEqual(['f4', 'f5', 'p0', 'p1']);
    expect(changed.some((c) => ['f3', 'f4', 'f5'].includes(c.id))).toBe(false);
  });

  it('moves a row within the list and leaves tiles untouched', () => {
    const cards = [...fav(2), ...plain(3)];
    const { rest } = splitFavorites(cards);
    const changed = reorderGroup(cards, ids(rest), 2, 0);
    const next = splitFavorites(apply(cards, changed));
    expect(ids(next.tiles)).toEqual(['f0', 'f1']);
    expect(ids(next.rest)).toEqual(['p2', 'p0', 'p1']);
    expect(changed.some((c) => c.id.startsWith('f'))).toBe(false);
  });

  it('keeps extra favorites ahead of the others and reorders within each kind', () => {
    const cards = [...fav(6), ...plain(3)];
    const { rest } = splitFavorites(cards);
    const changed = reorderGroup(cards, ids(rest), 4, 2);
    const next = splitFavorites(apply(cards, changed));
    expect(ids(next.tiles)).toEqual(['f0', 'f1', 'f2', 'f3']);
    expect(ids(next.rest)).toEqual(['f4', 'f5', 'p2', 'p0', 'p1']);
  });

  it('reorders extra favorites among themselves', () => {
    const cards = [...fav(6), ...plain(1)];
    const { rest } = splitFavorites(cards);
    const next = splitFavorites(apply(cards, reorderGroup(cards, ids(rest), 0, 1)));
    expect(ids(next.rest)).toEqual(['f5', 'f4', 'p0']);
  });

  it('keeps the tiles when a non-favorite moves up past extra favorites', () => {
    const cards = [
      makeCard({ id: 'P0', order: 0 }),
      ...Array.from({ length: 5 }, (_, i) =>
        makeCard({ id: `F${i}`, favorite: true, order: i + 1 }),
      ),
      makeCard({ id: 'P1', order: 6 }),
    ];
    const { rest } = splitFavorites(cards);
    expect(ids(rest)).toEqual(['F4', 'P0', 'P1']);
    const next = splitFavorites(apply(cards, reorderGroup(cards, ids(rest), 2, 1)));
    expect(ids(next.tiles)).toEqual(['F0', 'F1', 'F2', 'F3']);
    expect(ids(next.rest)).toEqual(['F4', 'P1', 'P0']);
  });

  it('refuses to move a non-favorite ahead of an extra favorite', () => {
    const cards = [...fav(6), ...plain(2)];
    const { rest } = splitFavorites(cards);
    expect(reorderGroup(cards, ids(rest), 2, 0)).toEqual([]);
    expect(reorderGroup(cards, ids(rest), 1, 2)).toEqual([]);
  });

  it('returns nothing for a no-op or out-of-range move', () => {
    const cards = [...fav(3), ...plain(2)];
    const { rest } = splitFavorites(cards);
    expect(reorderGroup(cards, ids(rest), 1, 1)).toEqual([]);
    expect(reorderGroup(cards, ids(rest), 0, 5)).toEqual([]);
  });
});
