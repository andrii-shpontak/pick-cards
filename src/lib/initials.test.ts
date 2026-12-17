import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('initials', () => {
  it('takes one letter from a single word', () => {
    expect(initials('атб')).toBe('А');
  });

  it('takes two letters from the first two words', () => {
    expect(initials('Наш Край Плюс')).toBe('НК');
  });

  it('handles empty names', () => {
    expect(initials('  ')).toBe('?');
  });
});
