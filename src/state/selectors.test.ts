import { describe, expect, it } from 'vitest';
import { makeCard } from '../test/factories';
import { filterCards, lastDigits, splitFavorites } from './selectors';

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
