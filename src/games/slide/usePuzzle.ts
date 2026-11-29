import { useCallback, useEffect, useState } from "react";
import { isSolved, moveTile, shuffleTiles, solvedTiles } from "./puzzle";
import { createRng, randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import type { PuzzleState } from "../../types/puzzle";
import type { Difficulty } from "../../types/session";
const initial = (size: number): PuzzleState => ({
  tiles: solvedTiles(size),
  moves: 0,
  elapsed: 0,
  status: "ready",
  history: [],
});
export function usePuzzle(
  size: number,
  imageId: string,
  keyboardBlocked = false,
  difficulty: Difficulty = "medium",
  restored?: PuzzleState,
) {
  const [state, setState] = useState<PuzzleState>(
    () => restored ?? initial(size),
  );
  const key = `${imageId}:${size}`;
  const [previousKey, setPreviousKey] = useState(key);
  if (previousKey !== key) {
    setPreviousKey(key);
    setState(initial(size));
  }
  // Counts only while the page is visible, like the other games.
  useGameTimer(state.status === "playing", () =>
    setState((s) => ({ ...s, elapsed: s.elapsed + 1 })),
  );
  const move = useCallback(
    (index: number) =>
      setState((s) => {
        if (s.status !== "playing") return s;
        const tiles = moveTile(s.tiles, index, size);
        return tiles
          ? {
              ...s,
              tiles,
              moves: s.moves + 1,
              history: [...s.history.slice(-199), s.tiles],
              status: isSolved(tiles) ? "solved" : "playing",
            }
          : s;
      }),
    [size],
  );
  /** A fresh shuffle; the daily puzzle passes its own seed. */
  const shuffle = (seed = randomSeed()) =>
    setState({
      ...initial(size),
      tiles: shuffleTiles(size, difficulty, createRng(seed)),
      status: "playing",
      seed,
    });
  const undo = () =>
    setState((s) =>
      s.status !== "playing" || !s.history.length
        ? s
        : {
            ...s,
            tiles: s.history[s.history.length - 1],
            history: s.history.slice(0, -1),
            moves: s.moves + 1,
          },
    );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        keyboardBlocked ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target as HTMLElement).closest?.(
          "input, select, textarea, [contenteditable]",
        )
      )
        return;
      const gap = state.tiles.indexOf(0);
      const offsets: Record<string, number> = {
        ArrowUp: size,
        ArrowDown: -size,
        ArrowLeft: 1,
        ArrowRight: -1,
      };
      // Arrows scroll the page as usual unless a puzzle is in play.
      if (event.key in offsets && state.status === "playing") {
        event.preventDefault();
        move(gap + offsets[event.key]);
      }
      if (event.key.toLowerCase() === "f") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => {});
      }
    };
    window.addEventListener("keydown", onKey);
    window.render_game_to_text = () =>
      JSON.stringify({
        ...state,
        history: undefined,
        size,
        imageId,
        coordinates: "row-major, top-left origin; 0 is gap",
      });
    window.advanceTime = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    return () => window.removeEventListener("keydown", onKey);
  }, [state, size, imageId, move, keyboardBlocked]);
  return {
    ...state,
    move,
    shuffle,
    undo,
    reset: () => setState(initial(size)),
  };
}
