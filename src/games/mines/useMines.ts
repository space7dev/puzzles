import { useCallback, useEffect, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { newBoard, reveal, tick, toggleFlag, undoMistake } from "./state";
import type { Difficulty } from "../../types/session";
import type { MinesGameState } from "../../types/mines";

export type MinesMode = "dig" | "flag";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useMines(
  initial: MinesGameState | undefined,
  difficulty: Difficulty,
  keyboardBlocked: boolean,
) {
  const [game, setGame] = useState(
    () => initial ?? newBoard(difficulty, randomSeed()),
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<MinesMode>("dig");

  useGameTimer(game.status === "playing", () => setGame(tick));

  const startNew = useCallback((level: Difficulty) => {
    setGame(newBoard(level, randomSeed()));
    setSelected(null);
  }, []);
  /** Tap/click/Enter: dig, or flag in flag mode (numbers still chord). */
  const act = useCallback(
    (cell: number) =>
      setGame((g) =>
        mode === "flag" && !g.revealed[cell] ? toggleFlag(g, cell) : reveal(g, cell),
      ),
    [mode],
  );
  const flag = useCallback(
    (cell: number) => setGame((g) => toggleFlag(g, cell)),
    [],
  );
  const takeBack = useCallback(() => setGame(undoMistake), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyboardBlocked) return;
      const target = event.target as HTMLElement;
      if (target.closest?.("input, select, textarea, [contenteditable]")) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (game.status !== "ready" && game.status !== "playing") return;
      if (event.key in arrows) {
        event.preventDefault();
        const [dr, dc] = arrows[event.key];
        setSelected((cell) => {
          if (cell === null) return 0;
          const row = Math.min(game.size - 1, Math.max(0, Math.floor(cell / game.size) + dr));
          const col = Math.min(game.size - 1, Math.max(0, (cell % game.size) + dc));
          return row * game.size + col;
        });
      } else if (event.key.toLowerCase() === "f" && selected !== null) {
        event.preventDefault();
        flag(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game.status, game.size, selected, flag]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({ game: "mines", selected, mode, ...game });
  }, [game, selected, mode]);

  return { game, selected, setSelected, mode, setMode, startNew, act, flag, takeBack };
}
