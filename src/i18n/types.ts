import type { uk } from './uk';

type Widen<T> = T extends string
  ? string
  : T extends readonly string[]
    ? readonly string[]
    : { -readonly [K in keyof T]: Widen<T[K]> };

export type Messages = Widen<typeof uk>;
