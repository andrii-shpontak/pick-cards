import { describe, expect, it } from 'vitest';
import { parseHash } from './parseHash';

describe('parseHash', () => {
  it('treats empty and root hashes as the home route', () => {
    expect(parseHash('')).toEqual({ segments: [], query: {} });
    expect(parseHash('#')).toEqual({ segments: [], query: {} });
    expect(parseHash('#/')).toEqual({ segments: [], query: {} });
  });

  it('splits path segments', () => {
    expect(parseHash('#/card/abc/edit').segments).toEqual(['card', 'abc', 'edit']);
  });

  it('ignores trailing and duplicate slashes', () => {
    expect(parseHash('#//card//abc/').segments).toEqual(['card', 'abc']);
  });

  it('parses the query string', () => {
    expect(parseHash('#/import?c=eyJ2IjoxfQ&x=1')).toEqual({
      segments: ['import'],
      query: { c: 'eyJ2IjoxfQ', x: '1' },
    });
  });

  it('decodes percent-encoded segments and tolerates malformed ones', () => {
    expect(parseHash('#/card/a%20b').segments).toEqual(['card', 'a b']);
    expect(parseHash('#/card/%E0%A4%A').segments).toEqual(['card', '%E0%A4%A']);
  });

  it('keeps base64url payload characters intact', () => {
    expect(parseHash('#/import?c=a-b_c').query).toEqual({ c: 'a-b_c' });
  });
});
