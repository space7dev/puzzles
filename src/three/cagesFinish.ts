import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { backOut, clamp01, createStage, envelope, smooth } from "./stage";

/**
 * Math Cages: every cage rises as one block, as tall as its target is big
 * among the board's cages, so the board becomes a little city skyline.
 * The buildings sway up and down a touch, then sink back.
 */
export const DURATION = 6.9;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "cages" }>) {
  const { size: n, cages } = finish;
  const stage = createStage(container, n);
  // Heights by rank, so a few huge products don't flatten the rest.
  const targets = [...new Set(cages.map((cage) => cage.target))].sort((a, b) => a - b);
  const heightOf = cages.map(({ target }) => targets.indexOf(target) / Math.max(targets.length - 1, 1));
  const cageOf: number[] = [];
  cages.forEach((cage, i) => cage.cells.forEach((cell) => (cageOf[cell] = i)));
  const delayOf = cages.map(({ cells }) => 0.3 + (Math.min(...cells.map((cell) => Math.floor(cell / n))) / n) * 0.7 + Math.random() * 0.15);

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.9, 0.5 * Math.sin((t - 1.3) * 0.85) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      for (const tile of tiles) {
        const cage = cageOf[tile.cell];
        if (cage === undefined) continue;
        const rise = backOut(clamp01((t - delayOf[cage]) / 0.7)) * (1 - smooth(4.9, 5.8, t));
        const sway = 1 + 0.08 * Math.sin(t * 2 + cage * 1.7) * envelope(1.6, 2.2, 4.4, 5.0, t);
        tile.lift(s * (0.2 + 1.5 * heightOf[cage]) * rise * sway);
      }
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
