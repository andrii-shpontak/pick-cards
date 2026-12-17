import { describe, expect, it } from 'vitest';
import { groupNumber } from './number';

describe('groupNumber', () => {
  it('groups by four', () => {
    expect(groupNumber('2000481248217')).toBe('2000 4812 4821 7');
    expect(groupNumber('1234')).toBe('1234');
    expect(groupNumber('')).toBe('');
  });

  it('keeps numbers that already contain spaces', () => {
    expect(groupNumber('200 0481 248217')).toBe('200 0481 248217');
  });
});
