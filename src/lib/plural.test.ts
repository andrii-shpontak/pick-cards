import { describe, expect, it } from 'vitest';
import { plural, pluralFor } from './plural';

const form = (n: number) => plural(n, 'one', 'few', 'many');

describe('plural', () => {
  it.each([1, 21, 31, 101, 1001])('%i takes the singular form', (n) => {
    expect(form(n)).toBe('one');
  });

  it.each([2, 3, 4, 22, 24, 102])('%i takes the few form', (n) => {
    expect(form(n)).toBe('few');
  });

  it.each([0, 5, 9, 10, 11, 12, 13, 14, 15, 20, 25, 100, 111, 112, 114])(
    '%i takes the many form',
    (n) => {
      expect(form(n)).toBe('many');
    },
  );
});

describe('pluralFor', () => {
  it('delegates to the Ukrainian rules', () => {
    expect(pluralFor('uk', 2, 'one', 'few', 'many')).toBe('few');
    expect(pluralFor('uk', 5, 'one', 'few', 'many')).toBe('many');
  });

  it('uses one and other for English', () => {
    expect(pluralFor('en', 1, 'one', 'few', 'many')).toBe('one');
    expect(pluralFor('en', 0, 'one', 'few', 'many')).toBe('many');
    expect(pluralFor('en', 2, 'one', 'few', 'many')).toBe('many');
    expect(pluralFor('en', 21, 'one', 'few', 'many')).toBe('many');
  });
});
