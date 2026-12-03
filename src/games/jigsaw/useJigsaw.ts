import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { randomSeed } from "../../lib/rng";
import { useGameTimer } from "../../hooks/useGameTimer";
import { layoutFor, positionOf } from "./logic";
import { applyHint, dropPiece, hintFor, looseOf, newJigsaw, relayout, tick, tidyTray } from "./state";
import type { Difficulty } from "../../types/session";
import type { JigsawGameState } from "../../types/jigsaw";

const arrows: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/** `wide`: whether the tray fits beside the board (else it goes below). */
export function useJigsaw(initial: JigsawGameState, wide: boolean, keyboardBlocked: boolean) {
  const [game, setGame] = useState(initial);
  // The pieces are laid out for game.wide; follow the screen when it changes.
  const layout = useMemo(() => layoutFor(game.size, game.wide), [game.size, game.wide]);
  useEffect(() => setGame((g) => relayout(g, wide)), [wide, game.wide]);
  const [selected, setSelected] = useState<number | null>(null);
  const wideRef = useRef(wide);
  wideRef.current = wide;

  useGameTimer(game.status === "playing", () => setGame(tick));

  const startNew = useCallback((difficulty: Difficulty, picture: { id: string; name: string }) => {
    setGame(newJigsaw(difficulty, randomSeed(), picture, wideRef.current));
    setSelected(null);
  }, []);
  const drop = useCallback((index: number, x: number, y: number) => {
    setGame((g) => dropPiece(g, index, x, y));
  }, []);
  const hint = useCallback(() => {
    const index = hintFor(game);
    if (index < 0) return;
    setGame(applyHint(game));
    setSelected(null);
  }, [game]);
  const tidy = useCallback(() => setGame(tidyTray), []);

  // A selected piece that has been placed (by a hint or a drop) is no longer selected.
  useEffect(() => {
    if (selected !== null && game.pieces[selected]?.placed) setSelected(null);
  }, [game, selected]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyboardBlocked || game.status !== "playing") return;
      const target = event.target as HTMLElement;
      if (target.closest?.("input, select, textarea, button, [contenteditable]")) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const loose = looseOf(game);
      if (!loose.length) return;
      if (event.key.toLowerCase() === "n") {
        // Next piece down the pile (Shift: back up), starting from the top.
        event.preventDefault();
        const top = loose.length - 1;
        const at = selected === null ? -1 : loose.indexOf(selected);
        const next = at < 0 ? top : (at + (event.shiftKey ? 1 : -1) + loose.length) % loose.length;
        setSelected(loose[next]);
        return;
      }
      if (event.key in arrows) {
        event.preventDefault();
        if (selected === null || game.pieces[selected].placed) {
          setSelected(loose[loose.length - 1]);
          return;
        }
        const step = event.shiftKey ? 1 : 0.25;
        const [dx, dy] = arrows[event.key];
        const [x, y] = positionOf(game.pieces[selected], selected, game.size);
        drop(selected, x + dx * step, y + dy * step);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboardBlocked, game, selected, drop]);

  // Test hook for the browser checks (development builds only).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.render_game_to_text = () => JSON.stringify({ game: "jigsaw", selected, layout, ...game });
  }, [game, selected, layout]);

  return { game, layout, selected, setSelected, startNew, drop, hint, tidy };
}
