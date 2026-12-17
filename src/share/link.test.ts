import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeCard } from '../test/factories';
import { decodeShare, encodeShare, fitsShareLimit, shareUrl } from './link';

function bytesToB64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const b64url = (text: string): string => bytesToB64url(new TextEncoder().encode(text));

function payloadKeys(param: string): string[] {
  const binary = atob(param.replace(/-/g, '+').replace(/_/g, '/'));
  const text = new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  return Object.keys(JSON.parse(text) as object).sort();
}

describe('share link', () => {
  it('reports whether a card fits into a link the importer accepts', () => {
    expect(fitsShareLimit(makeCard())).toBe(true);
    const longest = makeCard({
      name: 'Ж'.repeat(200),
      number: '9'.repeat(500),
      displayNumber: '8'.repeat(500),
      note: 'Ї'.repeat(1000),
    });
    expect(fitsShareLimit(longest)).toBe(decodeShare(encodeShare(longest)) !== null);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('round-trips Cyrillic, emoji and notes', () => {
    const card = makeCard({
      name: 'Сільпо «Мій магазин» 🛒',
      number: '4820000000017',
      color: '#12ab34',
      note: 'Знижка 5%\nдругий рядок 😀',
    });
    expect(decodeShare(encodeShare(card))).toEqual({
      v: 1,
      n: card.name,
      num: card.number,
      f: 'ean13',
      c: '#12ab34',
      note: card.note,
    });
  });

  it('keeps displayNumber as dn and omits empty optionals', () => {
    const withDn = decodeShare(encodeShare(makeCard({ displayNumber: '1234 5678' })));
    expect(withDn?.dn).toBe('1234 5678');
    const plain = decodeShare(encodeShare(makeCard()));
    expect(plain).not.toHaveProperty('note');
    expect(plain).not.toHaveProperty('dn');
  });

  it('never includes the cover or local ids', () => {
    expect(payloadKeys(encodeShare(makeCard({ coverImageId: 'cover-1' })))).toEqual([
      'c',
      'f',
      'n',
      'num',
      'v',
    ]);
  });

  it('produces a URL-safe payload without padding', () => {
    const encoded = encodeShare(makeCard({ name: '???>>>~~~ ёЁїЇ 🛒🛒', note: '~~~???' }));
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('builds an absolute URL under the base path', () => {
    vi.stubGlobal('window', { location: { origin: 'https://example.github.io' } });
    const url = shareUrl(makeCard());
    expect(url.startsWith(`https://example.github.io${import.meta.env.BASE_URL}#/import?c=`)).toBe(
      true,
    );
    expect(import.meta.env.BASE_URL.startsWith('/')).toBe(true);
    const param = url.split('c=')[1] ?? '';
    expect(decodeShare(param)?.num).toBe('4820000000017');
  });

  const valid = { v: 1, n: 'A', num: '1', f: 'ean13', c: '#aabbcc' };

  it.each([
    ['empty', ''],
    ['not base64url', 'abc$%^'],
    ['standard base64 chars', '+/+/'],
    ['not json', b64url('hello')],
    ['truncated json', b64url(JSON.stringify(valid)).slice(0, 20)],
    ['unknown version', b64url(JSON.stringify({ ...valid, v: 2 }))],
    ['missing version', b64url(JSON.stringify({ ...valid, v: undefined }))],
    ['invalid format', b64url(JSON.stringify({ ...valid, f: 'ean99' }))],
    ['invalid color', b64url(JSON.stringify({ ...valid, c: 'red' }))],
    ['short hex color', b64url(JSON.stringify({ ...valid, c: '#abc' }))],
    ['empty name', b64url(JSON.stringify({ ...valid, n: '' }))],
    ['numeric number', b64url(JSON.stringify({ ...valid, num: 1 }))],
    ['non-string note', b64url(JSON.stringify({ ...valid, note: 5 }))],
    ['array payload', b64url(JSON.stringify([valid]))],
    ['invalid utf-8', bytesToB64url(new Uint8Array([0xff, 0xfe, 0xfd]))],
    ['oversized name', b64url(JSON.stringify({ ...valid, n: 'x'.repeat(201) }))],
    ['oversized param', 'A'.repeat(4001)],
  ])('rejects %s', (_label, param) => {
    expect(decodeShare(param)).toBeNull();
  });

  it('accepts a minimal valid payload', () => {
    expect(decodeShare(b64url(JSON.stringify(valid)))).toEqual(valid);
  });
});
