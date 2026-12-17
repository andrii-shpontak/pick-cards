import { describe, expect, it } from 'vitest';
import { plural } from './plural';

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
