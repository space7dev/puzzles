import { useCallback, useEffect, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import {
  applyHint,
  clearBoard,
  enterDigit,
  eraseCell,
  hintTarget,
  newGame,
  tick,
  toggleNote,
  undo as undoMove,
} from "./state";
import type { Difficulty } from "../../types/session";
import type { SudokuGameState } from "../../types/sudoku";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useSudoku(
  initial: SudokuGameState | undefined,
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
    // Let "Preparing…" paint first; generation takes a few to ~100 ms.
    pending.current = window.setTimeout(() => {
      setGame(newGame(level, randomSeed()));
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

  const playing = game?.status === "playing" && !preparing;
  useGameTimer(playing, () => setGame((g) => g && tick(g)));

  const input = useCallback(
    (digit: number) => {
      if (selected === null || preparing) return;
      setGame(
        (g) =>
          g &&
          (notesMode
            ? toggleNote(g, selected, digit)
            : enterDigit(g, selected, digit)),
      );
    },
    [selected, notesMode, preparing],
  );
  const erase = useCallback(() => {
    if (selected !== null && !preparing)
      setGame((g) => g && eraseCell(g, selected));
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
  const moveSelection = useCallback((dRow: number, dCol: number) => {
    setSelected((cell) => {
      if (cell === null) return 0;
      const row = Math.min(8, Math.max(0, Math.floor(cell / 9) + dRow));
      const col = Math.min(8, Math.max(0, (cell % 9) + dCol));
      return row * 9 + col;
    });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyboardBlocked || !game || preparing) return;
      const target = event.target as HTMLElement;
      if (target.closest?.("input, select, textarea, [contenteditable]"))
        return;
      const command = event.ctrlKey || event.metaKey;
      if (command && !event.altKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
        return;
      }
      if (command || event.altKey || game.status !== "playing") return;
      if (event.key in arrows) {
        event.preventDefault();
        moveSelection(...arrows[event.key]);
      } else if (/^[1-9]$/.test(event.key)) {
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
  }, [keyboardBlocked, game, preparing, input, erase, undo, moveSelection]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "sudoku",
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
