import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { between, glowPoints, palette } from "./shared";
import { createStage, envelope, smooth } from "./stage";

/**
 * Word Search: the found words lift off the board one after another, letter
 * by letter, and drift up and around like fireflies, glowing, before
 * settling back into place.
 */
export const DURATION = 6.9;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "words" }>) {
  const { size: n, words } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  // Each letter flies with the first word it belongs to.
  const flight = new Map<number, { start: number; phase: number; height: number }>();
  words.forEach((cells, word) => {
    const start = 1.0 + (word / Math.max(words.length, 1)) * 2.0;
    cells.forEach((cell, k) => {
      if (!flight.has(cell)) flight.set(cell, { start: start + k * 0.07, phase: between(0, Math.PI * 2), height: between(1.1, 1.8) });
    });
  });
  const flying = [...flight.keys()];

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    const glow = glowPoints(flying.length, palette(dark).glow, s * 0.8, dark);
    stage.board.add(glow.points);

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.75, 0.3 * Math.sin((t - 1.3) * 0.8) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      for (const tile of tiles) {
        tile.lift(0.5);
        tile.group.position.x = tile.x;
        tile.group.position.y = tile.y;
        tile.group.rotation.set(0, 0, 0);
      }
      flying.forEach((cell, i) => {
        const tile = tiles[cell];
        const { start, phase, height } = flight.get(cell)!;
        const up = smooth(start, start + 1.1, t) * (1 - smooth(4.2, 5.0, t));
        const z = 0.5 + s * height * up + Math.sin(t * 2.1 + phase) * s * 0.15 * up;
        tile.group.position.set(
          tile.x + Math.sin(t * 1.3 + phase) * s * 0.35 * up,
          tile.y + Math.cos(t * 1.1 + phase) * s * 0.3 * up,
          z,
        );
        tile.group.rotation.set(Math.sin(t + phase) * 0.35 * up, Math.cos(t * 0.9 + phase) * 0.35 * up, Math.sin(t * 0.7 + phase) * 0.5 * up);
        // Each flying letter glows beneath, like a firefly.
        glow.set(i, tile.group.position.x, tile.group.position.y, up > 0.02 ? z - s * 0.15 : -10000);
      });
      glow.commit(t, envelope(1.0, 1.6, 4.4, 5.0, t));
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
