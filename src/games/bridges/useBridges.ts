import { useCallback, useEffect, useMemo, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import {
  applyHint,
  clearAll,
  clearIsland,
  cycleLink,
  hintFor,
  islandToward,
  linkToward,
  linksFor,
  newBridges,
  tick,
  undo as undoBridges,
} from "./state";
import type { Difficulty } from "../../types/session";
import type { BridgesGameState } from "../../types/bridges";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function useBridges(initial: BridgesGameState | undefined, difficulty: Difficulty, keyboardBlocked: boolean) {
  // Boards take a millisecond or two to make, so a first visit starts one straight away.
  const [game, setGame] = useState(() => initial ?? newBridges(difficulty, randomSeed()));
  /** The island picked for the keyboard (or last touched). */
  const [selected, setSelected] = useState<number | null>(null);
  const links = useMemo(() => linksFor(game), [game.islands, game.size]);

  const startNew = useCallback((level: Difficulty) => {
    setSelected(null);
    setGame(newBridges(level, randomSeed()));
  }, []);

  useGameTimer(game.status === "playing", () => setGame(tick));

  const cycle = useCallback((link: number) => setGame((g) => cycleLink(g, link, links)), [links]);
  const undo = useCallback(() => setGame(undoBridges), []);
  const clear = useCallback(() => setGame(clearAll), []);
  const hint = useCallback(() => {
    const link = hintFor(game);
    if (link < 0) return;
    setGame(applyHint(game, links));
    setSelected(links[link].a);
  }, [game, links]);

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
        if (selected === null) {
          setSelected(0);
          return;
        }
        const [dr, dc] = arrows[event.key];
        // Shift+arrow builds a bridge that way; a plain arrow moves to the next island.
        if (event.shiftKey) {
          const link = linkToward(links, selected, dr, dc);
          if (link >= 0) cycle(link);
          return;
        }
        const next = islandToward(game, selected, dr, dc);
        if (next >= 0) setSelected(next);
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selected !== null) {
        event.preventDefault();
        setGame((g) => clearIsland(g, selected, links));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, selected, links, undo, cycle]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () =>
      JSON.stringify({
        game: "bridges",
        selected,
        links,
        ...game,
        history: game.history.length,
      });
  }, [game, selected, links]);

  return { game, links, selected, setSelected, startNew, cycle, undo, clear, hint };
}
