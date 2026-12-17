interface ClearSource {
  target: EventTarget;
  event: string;
  when?: () => boolean;
}

const SUPPRESS_WINDOW_MS = 3000;

let suppressed = false;
let suppressedAt = 0;
let dispose: (() => void) | null = null;

// Some pickers (an iOS sheet) fire no event when dismissed, so the flag also expires on its own.
export function isPickerSuppressed(now: number = Date.now()): boolean {
  return suppressed && now - suppressedAt < SUPPRESS_WINDOW_MS;
}

// The system file picker hides the page; locking then would unmount the form holding the choice.
export function suppressUntil(sources: readonly ClearSource[]): void {
  dispose?.();
  suppressed = true;
  suppressedAt = Date.now();
  const handlers = sources.map((source) => {
    const handler = () => {
      if (source.when && !source.when()) return;
      dispose?.();
    };
    source.target.addEventListener(source.event, handler);
    return () => source.target.removeEventListener(source.event, handler);
  });
  dispose = () => {
    for (const remove of handlers) remove();
    suppressed = false;
    dispose = null;
  };
}

export function suppressAutoLockForPicker(input: HTMLInputElement | null): void {
  const sources: ClearSource[] = [
    { target: window, event: 'focus' },
    {
      target: document,
      event: 'visibilitychange',
      when: () => document.visibilityState === 'visible',
    },
  ];
  if (input) {
    sources.push({ target: input, event: 'change' });
    sources.push({ target: input, event: 'cancel' });
  }
  suppressUntil(sources);
}
