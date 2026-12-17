import { useMemo, useSyncExternalStore } from 'react';
import { parseHash, type ParsedHash } from './parseHash';

export { parseHash, type ParsedHash };

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getSnapshot(): string {
  return window.location.hash;
}

export function useRoute(): ParsedHash {
  const hash = useSyncExternalStore(subscribe, getSnapshot);
  return useMemo(() => parseHash(hash), [hash]);
}

export function navigate(
  path: string,
  options: { replace?: boolean; fromCard?: boolean } = {},
): void {
  const target = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (options.replace || options.fromCard) {
    // Neither replaceState nor pushState fires hashchange, so notify subscribers by hand.
    if (options.replace) history.replaceState(null, '', target);
    else history.pushState({ fromCard: true }, '', target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}
