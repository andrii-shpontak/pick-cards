import { describe, expect, it } from 'vitest';
import { makeCard } from '../test/factories';
import { buildBackup, mergePlan, parseBackup, planImport } from './format';

const valid = () =>
  JSON.stringify(
    buildBackup(
      [makeCard({ id: 'a', coverImageId: 'c1', note: 'n', displayNumber: '1 2', lastUsedAt: 5 })],
      [{ id: 'c1', data: 'data:image/webp;base64,AAAA', original: 'data:image/png;base64,BBBB' }],
    ),
  );

const envelopeKdf = () => ({
  name: 'PBKDF2-SHA256',
  salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
  iterations: 1000,
});
const envelope = () => ({
  app: 'pick-cards',
  version: 1,
  exportedAt: '2026-12-17T00:00:00.000Z',
  encrypted: true,
  kdf: envelopeKdf(),
  iv: 'AAAAAAAAAAAAAAAA',
  data: 'AAAA',
});

function mutate(change: (raw: Record<string, unknown>) => void): string {
  const raw = JSON.parse(valid()) as Record<string, unknown>;
  change(raw);
  return JSON.stringify(raw);
}

function firstCard(raw: Record<string, unknown>): Record<string, unknown> {
  return (raw.cards as Record<string, unknown>[])[0] as Record<string, unknown>;
}

describe('parseBackup', () => {
  it('accepts a valid file and keeps every field', () => {
    const result = parseBackup(valid());
    expect(result.ok).toBe(true);
    if (!result.ok || !('backup' in result)) throw new Error('not a plain backup');
    expect(result.backup.cards[0]).toMatchObject({
      id: 'a',
      coverImageId: 'c1',
      note: 'n',
      displayNumber: '1 2',
      lastUsedAt: 5,
    });
    expect(result.backup.covers[0]?.original).toBe('data:image/png;base64,BBBB');
  });

  it('reports not-json', () => {
    expect(parseBackup('{oops')).toEqual({ ok: false, error: 'not-json' });
  });

  it('reports not-pick-cards', () => {
    expect(parseBackup('[]')).toEqual({ ok: false, error: 'not-pick-cards' });
    expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, error: 'not-pick-cards' });
  });

  it('reports unsupported-version', () => {
    expect(parseBackup(mutate((r) => (r.version = 2)))).toEqual({
      ok: false,
      error: 'unsupported-version',
    });
  });

  it('accepts an encrypted envelope', () => {
    const result = parseBackup(JSON.stringify(envelope()));
    expect(result).toEqual({ ok: true, encrypted: envelope() });
  });

  it.each([
    ['missing kdf', (r: Record<string, unknown>) => delete r.kdf],
    ['unknown kdf name', (r: Record<string, unknown>) => (r.kdf = { ...envelopeKdf(), name: 'x' })],
    ['bad salt', (r: Record<string, unknown>) => (r.kdf = { ...envelopeKdf(), salt: '***' })],
    [
      'zero iterations',
      (r: Record<string, unknown>) => (r.kdf = { ...envelopeKdf(), iterations: 0 }),
    ],
    [
      'absurd iterations',
      (r: Record<string, unknown>) => (r.kdf = { ...envelopeKdf(), iterations: 1e12 }),
    ],
    ['bad iv', (r: Record<string, unknown>) => (r.iv = '!')],
    ['empty data', (r: Record<string, unknown>) => (r.data = '')],
    ['missing exportedAt', (r: Record<string, unknown>) => delete r.exportedAt],
  ])('rejects an envelope with %s', (_, change) => {
    const raw: Record<string, unknown> = { ...envelope() };
    change(raw);
    expect(parseBackup(JSON.stringify(raw))).toEqual({ ok: false, error: 'invalid' });
  });

  it.each([
    ['missing cards', (r: Record<string, unknown>) => delete r.cards],
    ['bad format', (r: Record<string, unknown>) => (firstCard(r).format = 'ean14')],
    ['bad color', (r: Record<string, unknown>) => (firstCard(r).color = 'red')],
    ['short hex', (r: Record<string, unknown>) => (firstCard(r).color = '#fff')],
    ['favorite not boolean', (r: Record<string, unknown>) => (firstCard(r).favorite = 1)],
    ['order NaN-like', (r: Record<string, unknown>) => (firstCard(r).order = 'x')],
    ['note not string', (r: Record<string, unknown>) => (firstCard(r).note = 5)],
    ['empty id', (r: Record<string, unknown>) => (firstCard(r).id = '')],
    [
      'cover without data url',
      (r: Record<string, unknown>) => (r.covers = [{ id: 'c', data: 'x' }]),
    ],
    [
      'duplicate card ids',
      (r: Record<string, unknown>) => (r.cards = [firstCard(r), firstCard(r)]),
    ],
    ['missing exportedAt', (r: Record<string, unknown>) => delete r.exportedAt],
  ])('rejects %s as invalid', (_name, change) => {
    expect(parseBackup(mutate(change))).toEqual({ ok: false, error: 'invalid' });
  });
});

describe('mergePlan', () => {
  it('skips duplicates by number (spaces ignored) and format', () => {
    const existing = [makeCard({ number: '1234 5678', format: 'code128' })];
    const incoming = [
      makeCard({ number: '12345678', format: 'code128' }),
      makeCard({ number: '12345678', format: 'ean8' }),
      makeCard({ number: '99' }),
    ];
    const { add, duplicates } = mergePlan(existing, incoming);
    expect(duplicates).toEqual([incoming[0]]);
    expect(add).toEqual([incoming[1], incoming[2]]);
  });

  it('skips duplicates inside the incoming set too', () => {
    const a = makeCard({ number: '5' });
    const b = makeCard({ number: '5' });
    expect(mergePlan([], [a, b])).toEqual({ add: [a], duplicates: [b] });
  });
});

describe('planImport', () => {
  const backup = buildBackup(
    [
      makeCard({ id: 'x', number: '1', order: 7, coverImageId: 'c1' }),
      makeCard({ id: 'y', number: '2', order: 3, coverImageId: 'gone' }),
    ],
    [{ id: 'c1', data: 'data:image/webp;base64,AA' }],
  );

  it('replace keeps own order and ids and drops dangling cover refs', () => {
    const plan = planImport(backup, 'replace', { existingCards: [], existingCoverIds: new Set() });
    expect(plan.cards.map((c) => [c.id, c.order])).toEqual([
      ['y', 3],
      ['x', 7],
    ]);
    expect(plan.cards[0]?.coverImageId).toBeUndefined();
    expect(plan.covers.map((c) => c.id)).toEqual(['c1']);
  });

  it('replace gives every extra card sharing a cover its own copy', () => {
    const shared = buildBackup(
      [
        makeCard({ id: 'a', number: '1', order: 0, coverImageId: 'c1' }),
        makeCard({ id: 'b', number: '2', order: 1, coverImageId: 'c1' }),
      ],
      [{ id: 'c1', data: 'data:image/webp;base64,AA' }],
    );
    let n = 0;
    const plan = planImport(shared, 'replace', {
      existingCards: [],
      existingCoverIds: new Set(),
      newId: () => `copy-${++n}`,
    });
    expect(plan.cards.map((c) => c.coverImageId)).toEqual(['c1', 'copy-1']);
    expect(plan.covers.map((c) => c.id)).toEqual(['c1', 'copy-1']);
  });

  it('merge appends after existing and regenerates colliding ids', () => {
    const existing = [makeCard({ id: 'x', number: '9', order: 4 })];
    let n = 0;
    const plan = planImport(backup, 'merge', {
      existingCards: existing,
      existingCoverIds: new Set(['c1']),
      newId: () => `new-${++n}`,
    });
    const x = plan.cards.find((c) => c.number === '1');
    expect(plan.cards.map((c) => c.order)).toEqual([5, 6]);
    expect(x?.id).toBe('new-1');
    expect(x?.coverImageId).toBe('new-2');
    expect(plan.covers[0]?.id).toBe('new-2');
  });
});
