export function resolveIntroNext(raw: string | undefined): string {
  if (!raw?.startsWith('#/') || raw.startsWith('#/intro')) return '/';
  return raw.slice(1);
}

export function introHref(next: string): string {
  return `#/intro?next=${encodeURIComponent(next)}`;
}
