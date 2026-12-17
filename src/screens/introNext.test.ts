import { describe, expect, it } from 'vitest';
import { introHref, resolveIntroNext } from './introNext';
import { parseHash } from '../router';

describe('resolveIntroNext', () => {
  it('defaults to home', () => {
    expect(resolveIntroNext(undefined)).toBe('/');
    expect(resolveIntroNext('')).toBe('/');
  });

  it('keeps in-app hash routes, including an import link', () => {
    expect(resolveIntroNext('#/settings')).toBe('/settings');
    expect(resolveIntroNext('#/import?c=abc_-')).toBe('/import?c=abc_-');
  });

  it('rejects anything that is not an in-app route', () => {
    expect(resolveIntroNext('https://evil.example')).toBe('/');
    expect(resolveIntroNext('//evil.example')).toBe('/');
    expect(resolveIntroNext('#/intro?next=x')).toBe('/');
  });
});

describe('introHref', () => {
  it('survives the hash router round trip', () => {
    const next = '#/import?c=eyJ2IjoxfQ';
    const { query } = parseHash(introHref(next));
    expect(query.next).toBe(next);
  });
});
