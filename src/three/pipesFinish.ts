import { DOWN, LEFT, RIGHT, UP } from "../games/pipes/logic";
import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { glowPoints } from "./shared";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Pipe Connect: the pipes stand up off the board, then glowing water flows
 * out from the source along the real connections, square by square, each
 * square hopping as the water reaches it.
 */
export const DURATION = 6.9;

const STEPS: [number, number, number, number][] = [
  // bit, the matching bit on the neighbour, row step, column step
  [UP, DOWN, -1, 0],
  [RIGHT, LEFT, 0, 1],
  [DOWN, UP, 1, 0],
  [LEFT, RIGHT, 0, -1],
];

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "pipes" }>) {
  const { size: n, open, source } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);

  // How many squares from the source the water travels to reach each square.
  const distance = open.map(() => -1);
  distance[source] = 0;
  const queue = [source];
  while (queue.length) {
    const cell = queue.shift()!;
    const row = Math.floor(cell / n);
    const col = cell % n;
    for (const [bit, back, dRow, dCol] of STEPS) {
      const r = row + dRow;
      const c = col + dCol;
      const next = r * n + c;
      if (!(open[cell] & bit) || r < 0 || c < 0 || r >= n || c >= n || !(open[next] & back) || distance[next] >= 0) continue;
      distance[next] = distance[cell] + 1;
      queue.push(next);
    }
  }
  const farthest = Math.max(...distance, 1);
  const step = Math.min(0.14, 2.6 / farthest);
  const arrive = distance.map((d) => (d < 0 ? Infinity : 1.2 + d * step));

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    const water = `#${cssColor(styleOf(container, "--hue"), "#60a5fa").getHexString()}`;
    const glow = glowPoints(tiles.length, [water, dark ? "#a5f3fc" : "#38bdf8"], s * 0.55, dark);
    stage.board.add(glow.points);

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.85, 0.4 * Math.sin((t - 1.3) * 0.85) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      const rise = backOut(clamp01((t - 0.35) / 0.7)) * (1 - smooth(5.0, 5.8, t));
      tiles.forEach((tile, cell) => {
        const since = t - arrive[cell];
        const hop = since > 0 ? Math.exp(-((since - 0.12) ** 2) * 40) : 0;
        const height = s * (0.15 * rise + 0.3 * hop * rise);
        tile.lift(height);
        const wet = since > 0 && rise > 0.05;
        glow.set(cell, tile.x, tile.y, wet ? height + s * 0.25 : -10000);
      });
      glow.commit(t * 3, envelope(1.1, 1.4, 4.8, 5.5, t));
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
