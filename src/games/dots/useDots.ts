import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { neighbours } from "./logic";
import {
  applyHint,
  beginStroke,
  clearAll,
  clearPair,
  commitStroke,
  hintFor,
  isLinked,
  newDots,
  ownersOf,
  strokeTowards,
  tick,
  undo as undoLines,
  withStroke,
  type Stroke,
} from "./state";
import type { Difficulty } from "../../types/session";
import type { DotsGameState } from "../../types/dots";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useDots(initial: DotsGameState | undefined, difficulty: Difficulty, keyboardBlocked: boolean) {
  const [game, setGame] = useState(initial);
  const [preparing, setPreparing] = useState(!initial);
  const [selected, setSelected] = useState<number | null>(null);
  // The line being drawn lives in a ref too, so quick pointer moves never read a stale one.
  const [stroke, setStrokeState] = useState<Stroke | null>(null);
  const strokeRef = useRef<Stroke | null>(null);
  const setStroke = (next: Stroke | null) => {
    strokeRef.current = next;
    setStrokeState(next);
  };
  const pending = useRef<number | undefined>(undefined);

  const startNew = useCallback((level: Difficulty) => {
    setPreparing(true);
    setSelected(null);
    setStroke(null);
    window.clearTimeout(pending.current);
    // Let "Preparing…" paint first; a hard board can take a moment.
    pending.current = window.setTimeout(() => {
      setGame(newDots(level, randomSeed()));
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

  /** Starts drawing at a square; false if there's nothing to draw from there. */
  const begin = useCallback(
    (cell: number) => {
      if (!game || preparing) return false;
      const next = beginStroke(game, cell);
      setStroke(next);
      return next !== null;
    },
    [game, preparing],
  );
  /** Pulls the line being drawn towards a square; returns its new end. */
  const extend = useCallback(
    (cell: number) => {
      const current = strokeRef.current;
      if (!current || !game) return null;
      const path = strokeTowards(game, current, cell);
      if (path !== current.path) setStroke({ pair: current.pair, path });
      return { path, linked: isLinked(game, current.pair, path) };
    },
    [game],
  );
  const end = useCallback(() => {
    const current = strokeRef.current;
    if (!current) return;
    setStroke(null);
    setGame((g) => g && commitStroke(g, current));
  }, []);

  const undo = useCallback(() => {
    if (!preparing && !strokeRef.current) setGame((g) => g && undoLines(g));
  }, [preparing]);
  const clear = useCallback(() => {
    if (!preparing) setGame((g) => g && clearAll(g));
  }, [preparing]);
  const hint = useCallback(() => {
    if (!game || preparing || strokeRef.current) return;
    const pair = hintFor(game);
    if (pair < 0) return;
    setGame(applyHint(game));
    setSelected(game.solution[pair][game.solution[pair].length - 1]);
  }, [game, preparing]);

  // What the board shows: the saved lines, with any line being drawn laid over them.
  const paths = useMemo(() => (game && stroke ? withStroke(game.paths, stroke) : game?.paths), [game, stroke]);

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
      const drawing = strokeRef.current;
      if (event.key in arrows) {
        event.preventDefault();
        const [dr, dc] = arrows[event.key];
        const from = drawing ? drawing.path[drawing.path.length - 1] : selected;
        if (from === null) {
          setSelected(0);
          return;
        }
        const row = Math.floor(from / n) + dr;
        const col = (from % n) + dc;
        if (row < 0 || row >= n || col < 0 || col >= n) return;
        const next = row * n + col;
        if (!drawing) {
          setSelected(next);
          return;
        }
        if (!neighbours(from, n).includes(next)) return;
        const moved = extend(next);
        if (!moved) return;
        setSelected(moved.path[moved.path.length - 1]);
        if (moved.linked) end();
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (drawing) end();
        else if (selected !== null) begin(selected);
        return;
      }
      if (event.key === "Escape" && drawing) {
        end();
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selected !== null && !drawing) {
        event.preventDefault();
        setGame((g) => g && clearPair(g, ownersOf(g)[selected]));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, preparing, selected, undo, begin, extend, end]);

  // A dialog opening mid-line (keyboard drawing) finishes the line.
  useEffect(() => {
    if (keyboardBlocked && strokeRef.current) end();
  }, [keyboardBlocked, end]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "dots",
        preparing,
        selected,
        drawing: stroke?.pair ?? null,
        ...(game && { ...game, history: game.history.length }),
      });
  }, [game, preparing, selected, stroke]);

  return { game, paths, stroke, preparing, selected, setSelected, startNew, begin, extend, end, undo, clear, hint };
}
