import { useCallback, useEffect, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import {
  CROSS,
  FLOWER,
  applyHint,
  clearMarks,
  crossCells,
  cycle,
  hintFor,
  newGarden,
  setMark,
  tick,
  undo as undoMarks,
} from "./state";
import type { Difficulty } from "../../types/session";
import type { GardenGameState } from "../../types/garden";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useGarden(initial: GardenGameState | undefined, difficulty: Difficulty, keyboardBlocked: boolean) {
  const [game, setGame] = useState(initial);
  const [preparing, setPreparing] = useState(!initial);
  const [selected, setSelected] = useState<number | null>(null);
  const pending = useRef<number | undefined>(undefined);

  const startNew = useCallback((level: Difficulty) => {
    setPreparing(true);
    setSelected(null);
    window.clearTimeout(pending.current);
    // Let "Preparing…" paint first; a hard garden can take ~100 ms.
    pending.current = window.setTimeout(() => {
      setGame(newGarden(level, randomSeed()));
      setPreparing(false);
    }, 30);
  }, []);

  // First visit (or an unreadable save): make a garden straight away.
  const startedWithout = useRef(!initial);
  useEffect(() => {
    if (startedWithout.current) startNew(difficulty);
    return () => window.clearTimeout(pending.current);
    // Only on mount; later gardens start from the New garden button.
  }, []);

  useGameTimer(game?.status === "playing" && !preparing, () => setGame((g) => g && tick(g)));

  const tap = useCallback(
    (cell: number) => {
      if (preparing) return;
      setSelected(cell);
      setGame((g) => g && cycle(g, cell));
    },
    [preparing],
  );
  const stroke = useCallback(
    (cells: number[]) => {
      if (!preparing) setGame((g) => g && crossCells(g, cells));
    },
    [preparing],
  );
  const undo = useCallback(() => {
    if (!preparing) setGame((g) => g && undoMarks(g));
  }, [preparing]);
  const clear = useCallback(() => {
    if (!preparing) setGame((g) => g && clearMarks(g));
  }, [preparing]);
  const hint = useCallback(() => {
    if (!game || preparing) return;
    const next = hintFor(game);
    if (!next) return;
    setGame(applyHint(game));
    setSelected(next.cell);
  }, [game, preparing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyboardBlocked || !game || preparing) return;
      const target = event.target as HTMLElement;
      if (target.closest?.("input, select, textarea, [contenteditable]")) return;
      const command = event.ctrlKey || event.metaKey;
      if (command && !event.altKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
        return;
      }
      if (command || event.altKey || game.status !== "playing") return;
      const n = game.size;
      if (event.key in arrows) {
        event.preventDefault();
        const [dr, dc] = arrows[event.key];
        setSelected((cell) => {
          if (cell === null) return 0;
          const row = Math.min(n - 1, Math.max(0, Math.floor(cell / n) + dr));
          const col = Math.min(n - 1, Math.max(0, (cell % n) + dc));
          return row * n + col;
        });
        return;
      }
      if (selected === null) return;
      const key = event.key.toLowerCase();
      if (key === "x") setGame((g) => g && setMark(g, selected, CROSS));
      else if (key === "f") setGame((g) => g && setMark(g, selected, FLOWER));
      else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        setGame((g) => (g && g.marks[selected] ? setMark(g, selected, g.marks[selected]) : g));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, preparing, selected, undo]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "garden",
        preparing,
        selected,
        ...(game && { ...game, history: game.history.length }),
      });
  }, [game, preparing, selected]);

  return { game, preparing, selected, setSelected, startNew, tap, stroke, undo, clear, hint };
}
