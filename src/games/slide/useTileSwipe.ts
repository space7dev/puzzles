import { useRef } from "react";
import type { PointerEvent } from "react";
import type { SwipeStart } from "../../types/improvements";
export function useTileSwipe(
  tiles: number[],
  size: number,
  enabled: boolean,
  onMove: (index: number) => void,
) {
  const start = useRef<SwipeStart | undefined>(undefined);
  const ignoreClick = useRef(false);
  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>, index: number) {
      ignoreClick.current = false;
      if (!enabled || !event.isPrimary) return;
      start.current = {
        x: event.clientX,
        y: event.clientY,
        index,
        pointerId: event.pointerId,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp(event: PointerEvent<HTMLButtonElement>) {
      const gesture = start.current;
      start.current = undefined;
      if (!gesture || !enabled || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.x,
        dy = event.clientY - gesture.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
      ignoreClick.current = true;
      const gap = tiles.indexOf(0);
      const offset =
        Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * size;
      if (gesture.index + offset === gap) onMove(gesture.index);
    },
    onPointerCancel() {
      start.current = undefined;
    },
    onClick(index: number) {
      if (ignoreClick.current) {
        ignoreClick.current = false;
        return;
      }
      onMove(index);
    },
  };
}
