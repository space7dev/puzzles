import { useCallback, useEffect, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { matchSelection, hint as revealHint, newWordSearch, select, tick } from "./state";
import type { WordsGameState, WordsSettings } from "../../types/words";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useWords(initial: WordsGameState | undefined, settings: WordsSettings, keyboardBlocked: boolean) {
  const [game, setGame] = useState(
    () => initial ?? newWordSearch(settings.difficulty, settings.theme, randomSeed()),
  );
  const [cursor, setCursor] = useState<number | null>(null);
  /** First end of a tap-tap (or keyboard) selection. */
  const [anchor, setAnchor] = useState<number | null>(null);

  useGameTimer(game.status === "playing", () => setGame(tick));

  const startNew = useCallback((options: WordsSettings) => {
    setGame(newWordSearch(options.difficulty, options.theme, randomSeed()));
    setCursor(null);
    setAnchor(null);
  }, []);
  /** Tries a selection; returns true if it found a word. */
  const submit = useCallback(
    (cells: number[]) => {
      const found = matchSelection(game, cells) >= 0;
      if (found) setGame(select(game, cells));
      return found;
    },
    [game],
  );
  const hint = useCallback(() => setGame(revealHint), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyboardBlocked || game.status !== "playing") return;
      const target = event.target as HTMLElement;
      if (target.closest?.("input, select, textarea, [contenteditable]")) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Escape" && anchor !== null) {
        setAnchor(null);
      } else if (event.key in arrows) {
        event.preventDefault();
        const [dr, dc] = arrows[event.key];
        setCursor((cell) => {
          if (cell === null) return 0;
          const row = Math.min(game.size - 1, Math.max(0, Math.floor(cell / game.size) + dr));
          const col = Math.min(game.size - 1, Math.max(0, (cell % game.size) + dc));
          return row * game.size + col;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game.status, game.size, anchor]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () => JSON.stringify({ game: "words", cursor, anchor, ...game });
  }, [game, cursor, anchor]);

  return { game, cursor, setCursor, anchor, setAnchor, startNew, submit, hint };
}
