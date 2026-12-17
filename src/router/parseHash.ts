export interface ParsedHash {
  segments: string[];
  query: Record<string, string>;
}

export function parseHash(hash: string): ParsedHash {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const queryStart = raw.indexOf('?');
  const pathPart = queryStart === -1 ? raw : raw.slice(0, queryStart);
  const queryPart = queryStart === -1 ? '' : raw.slice(queryStart + 1);

  const segments = pathPart
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  const query: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(queryPart)) {
    query[key] = value;
  }

  return { segments, query };
}
