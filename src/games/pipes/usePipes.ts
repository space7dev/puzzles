import { useCallback, useEffect, useMemo, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { connectedFrom } from "./logic";
import { applyHint, hintTarget, masksOf, newPipes, rotate, tick, toggleLock, undo as undoTurn } from "./state";
import type { Difficulty } from "../../types/session";
import type { PipesGameState } from "../../types/pipes";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function usePipes(initial: PipesGameState | undefined, difficulty: Difficulty, keyboardBlocked: boolean) {
  const [game, setGame] = useState(() => initial ?? newPipes(difficulty, randomSeed()));
  const [selected, setSelected] = useState<number | null>(null);
  const reached = useMemo(() => connectedFrom(masksOf(game), game.size, game.source), [game]);

  useGameTimer(game.status === "playing", () => setGame(tick));

  const startNew = useCallback((level: Difficulty) => {
    setGame(newPipes(level, randomSeed()));
    setSelected(null);
  }, []);
  const turn = useCallback((cell: number, by = 1) => setGame((g) => rotate(g, cell, by)), []);
  const lock = useCallback((cell: number) => setGame((g) => toggleLock(g, cell)), []);
  const undo = useCallback(() => setGame(undoTurn), []);
  const hint = useCallback(() => {
    const cell = hintTarget(game, reached);
    if (cell < 0) return;
    setGame(applyHint(game, cell));
    setSelected(cell);
  }, [game, reached]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyboardBlocked) return;
      const target = event.target as HTMLElement;
      if (target.closest?.("input, select, textarea, [contenteditable]")) return;
      const command = event.ctrlKey || event.metaKey;
      if (command && !event.altKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
        return;
      }
      if (command || event.altKey || game.status !== "playing") return;
      if (event.key in arrows) {
        event.preventDefault();
        const [dr, dc] = arrows[event.key];
        setSelected((cell) => {
          if (cell === null) return 0;
          const row = Math.min(game.size - 1, Math.max(0, Math.floor(cell / game.size) + dr));
          const col = Math.min(game.size - 1, Math.max(0, (cell % game.size) + dc));
          return row * game.size + col;
        });
      } else if (selected !== null && event.key.toLowerCase() === "r") {
        event.preventDefault();
        turn(selected, event.shiftKey ? -1 : 1);
      } else if (selected !== null && event.key.toLowerCase() === "l") {
        event.preventDefault();
        lock(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game.status, game.size, selected, turn, lock, undo]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({ game: "pipes", selected, reached: reached.size, ...game, history: game.history.length });
  }, [game, selected, reached]);

  return { game, reached, selected, setSelected, startNew, turn, lock, undo, hint };
}
