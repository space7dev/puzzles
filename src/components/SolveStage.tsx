import { useEffect, useRef } from "react";
import type { SolveFinish } from "../types/finish";

/** Each puzzle's 3D finish, loaded only when that puzzle is solved. */
const SCENES = {
  nonogram: () => import("../three/nonogramFinish"),
  garden: () => import("../three/gardenFinish"),
  bridges: () => import("../three/bridgesFinish"),
  sudoku: () => import("../three/sudokuFinish"),
  cages: () => import("../three/cagesFinish"),
  sums: () => import("../three/sumsFinish"),
  light: () => import("../three/lightFinish"),
  mines: () => import("../three/minesFinish"),
  slide: () => import("../three/slideFinish"),
  jigsaw: () => import("../three/jigsawFinish"),
  pipes: () => import("../three/pipesFinish"),
  dots: () => import("../three/dotsFinish"),
  words: () => import("../three/wordsFinish"),
} as const;

/** How long a 3D finish plays, in milliseconds (the scenes run 7 seconds). */
export const FINISH_DURATION = 7200;

/**
 * A puzzle's own 3D finish over its solved board. If it can't play (no
 * WebGL), `onFail` lets the celebration fall back to its usual effects.
 */
export function SolveStage({ finish, onFail }: { finish: SolveFinish; onFail: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const failed = useRef(onFail);
  failed.current = onFail;

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    SCENES[finish.kind]()
      .then(({ playFinish }) => {
        const element = container.current;
        if (cancelled || !element) return;
        // Each scene takes its own kind of finish.
        stop = (playFinish as (element: HTMLElement, finish: SolveFinish) => () => void)(element, finish);
      })
      .catch((error) => {
        if (import.meta.env.DEV) console.warn("3D finish unavailable:", error);
        if (!cancelled) failed.current();
      });
    return () => {
      cancelled = true;
      stop?.();
    };
    // The finish is fixed for this solve.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={container} className="solve-stage" />;
}
