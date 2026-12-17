import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { backOut, clamp01, createStage, envelope, smooth } from "./stage";

/**
 * Sudoku: the nine boxes rise as blocks in a ripple from the top-left,
 * drift apart a little and bob in a wave, then come back together flat.
 */
export const DURATION = 6.9;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "sudoku" }>) {
  const stage = createStage(container, finish.size);
  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.85, 0.45 * Math.sin((t - 1.3) * 0.9) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      for (const tile of tiles) {
        const row = Math.floor(tile.cell / 9);
        const col = tile.cell % 9;
        const boxRow = Math.floor(row / 3);
        const boxCol = Math.floor(col / 3);
        const order = boxRow + boxCol;
        const rise = backOut(clamp01((t - 0.3 - order * 0.16) / 0.6)) * (1 - smooth(4.9 + order * 0.08, 5.7 + order * 0.08, t));
        const wave = 1 + 0.4 * Math.sin(t * 2.3 - order * 1.1) * envelope(1.5, 2.1, 4.5, 5.1, t);
        tile.lift(s * 0.55 * rise * wave);
        // The boxes drift apart from the middle one.
        const spread = s * 0.3 * rise;
        tile.group.position.x = tile.x + (boxCol - 1) * spread;
        tile.group.position.y = tile.y - (boxRow - 1) * spread;
      }
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
