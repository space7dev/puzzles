import { useEffect, useRef } from "react";

/** Calls `onTick` once a second while `running`, only when the page is visible. */
export function useGameTimer(running: boolean, onTick: () => void) {
  const tick = useRef(onTick);
  tick.current = onTick;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") tick.current();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);
}
