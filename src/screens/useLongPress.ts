import { useRef, type MouseEvent, type PointerEvent } from 'react';

const DELAY_MS = 500;
const MOVE_TOLERANCE_PX = 8;

export function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const fired = useRef(false);

  function cancel(): void {
    window.clearTimeout(timer.current);
  }

  return {
    onPointerDown(event: PointerEvent): void {
      fired.current = false;
      origin.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLongPress();
      }, DELAY_MS);
    },
    onPointerMove(event: PointerEvent): void {
      const moved = Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y);
      if (moved > MOVE_TOLERANCE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu(event: MouseEvent): void {
      event.preventDefault();
    },
    // The click that ends a long press must not open the card.
    onClick(event: MouseEvent, open: () => void): void {
      if (fired.current) {
        fired.current = false;
        event.preventDefault();
        return;
      }
      open();
    },
  };
}
