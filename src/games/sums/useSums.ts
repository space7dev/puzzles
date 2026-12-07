import { useCallback, useEffect, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { applyHint, clearBoard, enterDigit, eraseCell, hintFor, newSums, tick, toggleNote, undo as undoSums, whiteToward } from "./state";
import type { Difficulty } from "../../types/session";
import type { SumsGameState } from "../../types/sums";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useSums(initial: SumsGameState | undefined, difficulty: Difficulty, keyboardBlocked: boolean) {
  const [game, setGame] = useState(initial);
  const [preparing, setPreparing] = useState(!initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const pending = useRef<number | undefined>(undefined);

  const startNew = useCallback((level: Difficulty) => {
    setPreparing(true);
    setSelected(null);
    window.clearTimeout(pending.current);
    // Let "Preparing…" paint first; a hard board can take a moment.
    pending.current = window.setTimeout(() => {
      setGame(newSums(level, randomSeed()));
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

  const input = useCallback(
    (digit: number) => {
      if (selected === null || preparing) return;
      setGame((g) => g && (notesMode ? toggleNote(g, selected, digit) : enterDigit(g, selected, digit)));
    },
    [selected, preparing, notesMode],
  );
  const erase = useCallback(() => {
    if (selected !== null && !preparing) setGame((g) => g && eraseCell(g, selected));
  }, [selected, preparing]);
  const undo = useCallback(() => {
    if (!preparing) setGame((g) => g && undoSums(g));
  }, [preparing]);
  const clear = useCallback(() => {
    if (!preparing) setGame((g) => g && clearBoard(g));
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
          setSelected(game.white.indexOf(true));
          return;
        }
        const [dr, dc] = arrows[event.key];
        const next = whiteToward(game, selected, dr, dc);
        if (next >= 0) setSelected(next);
        return;
      }
      if (event.key.toLowerCase() === "n") {
        setNotesMode((on) => !on);
        return;
      }
      if (/^[1-9]$/.test(event.key)) {
        event.preventDefault();
        input(Number(event.key));
      } else if (["Delete", "Backspace", "0"].includes(event.key)) {
        event.preventDefault();
        erase();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, preparing, selected, undo, input, erase]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "sums",
        preparing,
        selected,
        notesMode,
        ...(game && { ...game, history: game.history.length }),
      });
  }, [game, preparing, selected, notesMode]);

  return { game, preparing, selected, setSelected, notesMode, setNotesMode, startNew, input, erase, undo, clear, hint };
}
