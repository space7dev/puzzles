import { useCallback, useEffect, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { NONOGRAM_SIZES } from "./logic";
import { pictureLuminance } from "./picture";
import {
  applyHint,
  applyMarks,
  clearMarks,
  hintTarget,
  newPuzzle,
  strokeValue,
  tick,
  undo as undoMarks,
} from "./state";
import type { PuzzleImage } from "../../types/puzzle";
import type { Mark, NonogramGameState, NonogramSettings } from "../../types/nonogram";

export type NonogramMode = "fill" | "cross";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useNonogram(
  initial: NonogramGameState | undefined,
  settings: NonogramSettings,
  pictures: PuzzleImage[],
  keyboardBlocked: boolean,
) {
  const [game, setGame] = useState(initial);
  const [preparing, setPreparing] = useState(!initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<NonogramMode>("fill");
  const [notice, setNotice] = useState("");
  const request = useRef(0);

  const startNew = useCallback(
    async (options: NonogramSettings) => {
      const id = ++request.current;
      setPreparing(true);
      setSelected(null);
      setNotice("");
      // Let "Preparing…" paint before the (brief) generation work.
      await new Promise((resolve) => window.setTimeout(resolve, 30));
      const seed = randomSeed();
      let next: NonogramGameState;
      const picture =
        options.source === "picture"
          ? (pictures.find((p) => p.id === options.pictureId) ?? pictures[0])
          : undefined;
      try {
        next = picture
          ? newPuzzle(options.difficulty, seed, {
              id: picture.id,
              name: picture.name,
              luminance: await pictureLuminance(
                picture.src,
                NONOGRAM_SIZES[options.difficulty],
              ),
            })
          : newPuzzle(options.difficulty, seed);
      } catch {
        next = newPuzzle(options.difficulty, seed);
        setNotice("That picture couldn't be opened, so here's a random pattern.");
      }
      if (id !== request.current) return; // a newer request replaced this one
      setGame(next);
      setPreparing(false);
    },
    [pictures],
  );

  // First visit (or an unreadable save): make a puzzle straight away.
  const startedWithout = useRef(!initial);
  useEffect(() => {
    if (startedWithout.current) void startNew(settings);
    // Only on mount; later puzzles start from the New puzzle button.
  }, []);

  useGameTimer(game?.status === "playing" && !preparing, () =>
    setGame((g) => g && tick(g)),
  );

  const paint = useCallback(
    (cells: number[], value: Mark) => {
      if (!preparing) setGame((g) => g && applyMarks(g, cells, value));
    },
    [preparing],
  );
  /** Keyboard/tap on one cell: toggle it in the given (or current) mode. */
  const toggle = useCallback(
    (cell: number, as: NonogramMode = mode) => {
      if (!game || preparing) return;
      paint([cell], strokeValue(game.marks[cell], as));
    },
    [game, preparing, mode, paint],
  );
  const undo = useCallback(() => {
    if (!preparing) setGame((g) => g && undoMarks(g));
  }, [preparing]);
  const clear = useCallback(() => {
    if (!preparing) setGame((g) => g && clearMarks(g));
  }, [preparing]);
  const hint = useCallback(() => {
    if (!game || preparing || game.status !== "playing") return;
    const cell = hintTarget(game);
    if (cell < 0) return;
    setGame(applyHint(game, cell));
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
      const size = game.size;
      if (event.key in arrows) {
        event.preventDefault();
        const [dr, dc] = arrows[event.key];
        setSelected((cell) => {
          if (cell === null) return 0;
          const row = Math.min(size - 1, Math.max(0, Math.floor(cell / size) + dr));
          const col = Math.min(size - 1, Math.max(0, (cell % size) + dc));
          return row * size + col;
        });
      } else if (selected !== null) {
        const key = event.key.toLowerCase();
        if (key === "f") toggle(selected, "fill");
        else if (key === "x") toggle(selected, "cross");
        else if (key === "backspace" || key === "delete") paint([selected], 0);
        else return;
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, preparing, selected, toggle, paint, undo]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "nonogram",
        preparing,
        selected,
        mode,
        ...(game && { ...game, history: game.history.length }),
      });
  }, [game, preparing, selected, mode]);

  return {
    game,
    preparing,
    notice,
    selected,
    setSelected,
    mode,
    setMode,
    startNew,
    paint,
    toggle,
    undo,
    clear,
    hint,
  };
}
