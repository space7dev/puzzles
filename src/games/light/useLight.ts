import { useCallback, useEffect, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { DOT, LAMP, NONE, applyHint, clearAll, cycleMark, hintFor, newLight, setMark, tick, undo as undoMarks, whiteToward } from "./state";
import { WHITE } from "./logic";
import type { Difficulty } from "../../types/session";
import type { LightGameState, LightMark } from "../../types/light";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useLight(initial: LightGameState | undefined, difficulty: Difficulty, keyboardBlocked: boolean) {
  const [game, setGame] = useState(initial);
  const [preparing, setPreparing] = useState(!initial);
  const [selected, setSelected] = useState<number | null>(null);
  const pending = useRef<number | undefined>(undefined);

  const startNew = useCallback((level: Difficulty) => {
    setPreparing(true);
    setSelected(null);
    window.clearTimeout(pending.current);
    // Let "Preparing…" paint first; a hard board can take a moment.
    pending.current = window.setTimeout(() => {
      setGame(newLight(level, randomSeed()));
      setPreparing(false);
    }, 30);
  }, []);

  // First visit (or an unreadable save): make a board straight away.
  const startedWithout = useRef(!initial);
  useEffect(() => {
    if (startedWithout.current) startNew(difficulty);
    return () => window.clearTimeout(pending.current);
    // Only on mount; later boards start from the New board button.
  }, []);

  useGameTimer(game?.status === "playing" && !preparing, () => setGame((g) => g && tick(g)));

  const cycle = useCallback(
    (cell: number) => {
      if (!preparing) setGame((g) => g && cycleMark(g, cell));
    },
    [preparing],
  );
  const mark = useCallback(
    (cell: number, value: LightMark) => {
      if (!preparing) setGame((g) => g && setMark(g, cell, value));
    },
    [preparing],
  );
  const undo = useCallback(() => {
    if (!preparing) setGame((g) => g && undoMarks(g));
  }, [preparing]);
  const clear = useCallback(() => {
    if (!preparing) setGame((g) => g && clearAll(g));
  }, [preparing]);
  const hint = useCallback(() => {
    if (!game || preparing) return;
    const cell = hintFor(game);
    if (cell < 0) return;
    setGame(applyHint(game));
    setSelected(cell);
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
      if (event.key in arrows) {
        event.preventDefault();
        if (selected === null) {
          setSelected(game.board.indexOf(WHITE));
          return;
        }
        const [dr, dc] = arrows[event.key];
        const next = whiteToward(game, selected, dr, dc);
        if (next >= 0) setSelected(next);
        return;
      }
      if (selected === null) return;
      const key = event.key.toLowerCase();
      const value = key === "l" ? LAMP : key === "x" || key === "." ? DOT : key === "delete" || key === "backspace" ? NONE : null;
      if (value !== null) {
        event.preventDefault();
        mark(selected, value);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        cycle(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, preparing, selected, undo, mark, cycle]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({ game: "light", preparing, selected, ...(game && { ...game, history: game.history.length }) });
  }, [game, preparing, selected]);

  return { game, preparing, selected, setSelected, startNew, cycle, mark, undo, clear, hint };
}
