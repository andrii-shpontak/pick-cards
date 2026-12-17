import type { Card } from '../model/types';

export function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: crypto.randomUUID(),
    name: 'Test',
    number: '4820000000017',
    format: 'ean13',
    color: '#FF6B35',
    favorite: false,
    order: 0,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}
