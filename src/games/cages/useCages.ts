import { useCallback, useEffect, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import {
  applyHint,
  clearBoard,
  enterNumber,
  eraseCell,
  hintTarget,
  newCages,
  tick,
  toggleNote,
  undo as undoMove,
} from "./state";
import type { Difficulty } from "../../types/session";
import type { CagesGameState } from "../../types/cages";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useCages(
  initial: CagesGameState | undefined,
  difficulty: Difficulty,
  keyboardBlocked: boolean,
) {
  const [game, setGame] = useState(initial);
  const [preparing, setPreparing] = useState(!initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const pending = useRef<number | undefined>(undefined);

  const startNew = useCallback((level: Difficulty) => {
    setPreparing(true);
    setSelected(null);
    window.clearTimeout(pending.current);
    // Let "Preparing…" paint first; a hard puzzle can take ~100 ms.
    pending.current = window.setTimeout(() => {
      setGame(newCages(level, randomSeed()));
      setPreparing(false);
    }, 30);
  }, []);

  // First visit (or an unreadable save): make a puzzle straight away.
  const startedWithout = useRef(!initial);
  useEffect(() => {
    if (startedWithout.current) startNew(difficulty);
    return () => window.clearTimeout(pending.current);
    // Only on mount; later puzzles start from the New puzzle button.
  }, []);

  useGameTimer(game?.status === "playing" && !preparing, () => setGame((g) => g && tick(g)));

  const input = useCallback(
    (value: number) => {
      if (selected === null || preparing) return;
      setGame((g) => g && (notesMode ? toggleNote(g, selected, value) : enterNumber(g, selected, value)));
    },
    [selected, notesMode, preparing],
  );
  const erase = useCallback(() => {
    if (selected !== null && !preparing) setGame((g) => g && eraseCell(g, selected));
  }, [selected, preparing]);
  const undo = useCallback(() => {
    if (!preparing) setGame((g) => g && undoMove(g));
  }, [preparing]);
  const clear = useCallback(() => {
    if (!preparing) setGame((g) => g && clearBoard(g));
  }, [preparing]);
  const hint = useCallback(() => {
    if (!game || preparing) return;
    const target = hintTarget(game, selected);
    if (target < 0) return;
    setGame(applyHint(game, target));
    setSelected(target);
  }, [game, selected, preparing]);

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
      } else if (/^[1-9]$/.test(event.key) && Number(event.key) <= n) {
        event.preventDefault();
        input(Number(event.key));
      } else if (["Backspace", "Delete", "0"].includes(event.key)) {
        event.preventDefault();
        erase();
      } else if (event.key.toLowerCase() === "n") {
        setNotesMode((on) => !on);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, preparing, input, erase, undo]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "cages",
        preparing,
        selected,
        notesMode,
        ...(game && { ...game, history: game.history.length }),
      });
  }, [game, preparing, selected, notesMode]);

  return {
    game,
    preparing,
    selected,
    setSelected,
    notesMode,
    setNotesMode,
    startNew,
    input,
    erase,
    undo,
    clear,
    hint,
  };
}
