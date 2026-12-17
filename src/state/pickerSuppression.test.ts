import { describe, expect, it, vi } from 'vitest';
import { isPickerSuppressed, suppressUntil } from './pickerSuppression';

const fire = (target: EventTarget, event: string) => target.dispatchEvent(new Event(event));

describe('picker suppression', () => {
  it('stays on until the first clearing event, then a later hide locks again', () => {
    const input = new EventTarget();
    const win = new EventTarget();
    suppressUntil([
      { target: input, event: 'change' },
      { target: win, event: 'focus' },
    ]);
    expect(isPickerSuppressed()).toBe(true);
    fire(win, 'focus');
    expect(isPickerSuppressed()).toBe(false);
    fire(input, 'change');
    expect(isPickerSuppressed()).toBe(false);
  });

  it('clears on a chosen file', () => {
    const input = new EventTarget();
    suppressUntil([{ target: input, event: 'change' }]);
    fire(input, 'change');
    expect(isPickerSuppressed()).toBe(false);
  });

  it('ignores events whose condition does not hold', () => {
    const doc = new EventTarget();
    let visible = false;
    suppressUntil([{ target: doc, event: 'visibilitychange', when: () => visible }]);
    fire(doc, 'visibilitychange');
    expect(isPickerSuppressed()).toBe(true);
    visible = true;
    fire(doc, 'visibilitychange');
    expect(isPickerSuppressed()).toBe(false);
  });

  it('a new request replaces the previous listeners', () => {
    const a = new EventTarget();
    suppressUntil([{ target: a, event: 'change' }]);
    suppressUntil([{ target: new EventTarget(), event: 'change' }]);
    fire(a, 'change');
    expect(isPickerSuppressed()).toBe(true);
  });

  it('clears when the picker is cancelled', () => {
    const input = new EventTarget();
    suppressUntil([{ target: input, event: 'cancel' }]);
    fire(input, 'cancel');
    expect(isPickerSuppressed()).toBe(false);
  });

  it('expires on its own after three seconds', () => {
    const start = Date.now();
    suppressUntil([{ target: new EventTarget(), event: 'change' }]);
    expect(isPickerSuppressed(start + 2900)).toBe(true);
    expect(isPickerSuppressed(start + 3100)).toBe(false);
    const spy = vi.spyOn(Date, 'now').mockReturnValue(start + 5000);
    expect(isPickerSuppressed()).toBe(false);
    spy.mockRestore();
  });
});
