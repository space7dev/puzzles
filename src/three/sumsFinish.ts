import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { glowPoints, palette } from "./shared";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Cross Sums: the clue squares and blocks rise as pillars, then a lantern
 * runs along every sum from its clue, one after another, and each square
 * hops as the light passes over it.
 */
export const DURATION = 6.9;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "sums" }>) {
  const { size: n, runs } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  /** When each lantern sets off, and how long it takes. */
  const starts = runs.map((_, i) => 1.3 + (i / Math.max(runs.length, 1)) * 2.4);
  const travel = runs.map(({ cells }) => 0.3 + cells.length * 0.22);
  const gold = `#${cssColor(styleOf(document.documentElement, "--theme-gold"), "#f7c76b").getHexString()}`;
  const lanterns = glowPoints(runs.length, [gold, ...palette(dark).glow.slice(0, 2)], 0.3 * (stage.width / n), dark);
  stage.board.add(lanterns.points);

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    const open = tiles.map((tile) => tile.element.matches(".sums-cell"));
    const runsOf = tiles.map(() => [] as { run: number; index: number }[]);
    runs.forEach(({ cells }, run) => cells.forEach((cell, index) => runsOf[cell]?.push({ run, index })));

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.85, 0.35 * Math.sin((t - 1.3) * 0.8) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      const rise = backOut(clamp01((t - 0.35) / 0.7)) * (1 - smooth(5.0, 5.8, t));

      // How far along its run each lantern is, in squares (from the clue at -1).
      const along = runs.map((_, run) => ((t - starts[run]) / travel[run]) * (runs[run].cells.length + 1) - 1);
      tiles.forEach((tile, cell) => {
        if (!open[cell]) {
          tile.lift(s * 0.55 * rise);
          return;
        }
        let hop = 0;
        for (const { run, index } of runsOf[cell]) hop = Math.max(hop, Math.exp(-((along[run] - index) ** 2) * 2.5));
        tile.lift(s * (0.12 * rise + 0.35 * hop * rise));
      });

      runs.forEach(({ clue, cells }, run) => {
        const path = [clue, ...cells];
        const position = Math.min(Math.max(along[run] + 1, 0), path.length - 1);
        const from = tiles[path[Math.floor(position)]];
        const to = tiles[path[Math.min(Math.ceil(position), path.length - 1)]];
        const k = position - Math.floor(position);
        const lit = t > starts[run] && t < starts[run] + travel[run] + 0.3;
        lanterns.set(
          run,
          from.x + (to.x - from.x) * k,
          from.y + (to.y - from.y) * k,
          lit ? s * 0.75 : -10000,
        );
      });
      lanterns.commit(t, envelope(1.1, 1.5, 4.8, 5.2, t));
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
