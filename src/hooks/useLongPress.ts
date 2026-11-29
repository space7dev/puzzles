import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 10;

/**
 * Touch long-press for grid cells: holding still for ~0.45 s calls
 * `onLongPress(cell)`, and the click that follows is swallowed (check it
 * with `consumeClick()`). Mouse and pen are ignored; use right-click there.
 */
export function useLongPress(onLongPress: (cell: number) => void, enabled = true) {
  const press = useRef<{ timer: number; x: number; y: number } | undefined>(undefined);
  const swallow = useRef(false);
  const callback = useRef(onLongPress);
  callback.current = onLongPress;
  useEffect(() => () => window.clearTimeout(press.current?.timer), []);

  const cancel = () => {
    window.clearTimeout(press.current?.timer);
    press.current = undefined;
  };
  return {
    onPointerDown(event: PointerEvent, cell: number) {
      swallow.current = false;
      if (event.pointerType !== "touch" || !enabled) return;
      press.current = {
        x: event.clientX,
        y: event.clientY,
        timer: window.setTimeout(() => {
          swallow.current = true;
          press.current = undefined;
          callback.current(cell);
          navigator.vibrate?.(15);
        }, LONG_PRESS_MS),
      };
    },
    onPointerMove(event: PointerEvent) {
      const start = press.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE)
        cancel();
    },
    cancel,
    /** True (once) if this click is the tail end of a long press. */
    consumeClick() {
      const was = swallow.current;
      swallow.current = false;
      return was;
    },
  };
}
