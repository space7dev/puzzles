import { useEffect, useRef } from "react";
import { recordSolve } from "../lib/statsStore";
import type { DateKey } from "../lib/daily";
import type { Solve } from "../lib/stats";
import type { GameId } from "../types/game";

/**
 * Builds the solve to record, or undefined while the puzzle isn't solved.
 * Daily puzzles are identified by date, free play by seed.
 */
export function solveOf(
  game: GameId,
  solved: boolean,
  details: {
    seed: number;
    daily: DateKey | null;
    time: number;
    assisted: boolean;
    variant: { variant: string; label: string; rank: number };
  },
): Solve | undefined {
  if (!solved) return undefined;
  const { seed, daily, time, assisted, variant } = details;
  return {
    game,
    id: daily ? `${game}:daily:${daily}` : `${game}:${seed}`,
    ...variant,
    time,
    assisted,
    daily,
  };
}

/**
 * Records a solve in the stats when a puzzle is finished. Pass `undefined`
 * until the puzzle is solved. A puzzle that was already solved when the game
 * opened (e.g. after a reload) isn't counted again.
 */
export function useRecordSolve(solve: Solve | undefined) {
  const counted = useRef(solve?.id);
  const latest = useRef(solve);
  latest.current = solve;
  const id = solve?.id;
  useEffect(() => {
    if (!id || counted.current === id || !latest.current) return;
    counted.current = id;
    recordSolve(latest.current).catch(() => {
      /* Stats are a nice extra; the game carries on without them. */
    });
  }, [id]);
}
