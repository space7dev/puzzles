import { useEffect, useRef } from "react";
import { playPuzzleSound, unlockAudio } from "../lib/puzzleAudio";
import type { PuzzleState } from "../types/puzzle";
/** Plays a short note whenever `moves` increases; a chord on completion. */
export function usePuzzleSound(
  enabled: boolean,
  state: Pick<PuzzleState, "moves" | "status">,
) {
  const previousMoves = useRef(state.moves);
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, [enabled]);
  useEffect(() => {
    if (enabled && state.moves > previousMoves.current)
      playPuzzleSound(state.status === "solved");
    previousMoves.current = state.moves;
  }, [enabled, state.moves, state.status]);
}
