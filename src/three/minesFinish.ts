import { ConeGeometry, InstancedMesh, MeshLambertMaterial, Object3D, SphereGeometry, MeshBasicMaterial } from "three";
import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { glowPoints, palette } from "./shared";
import { backOut, clamp01, createStage, envelope, smooth } from "./stage";

/**
 * Mine Finder: a ripple runs out across the cleared field, the covered
 * squares lift and flip away, and where each mine was a glowing seed
 * appears and sprouts. Then the field settles flat again.
 */
export const DURATION = 6.9;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "mines" }>) {
  const { size: n, mines } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  const mineSet = new Set(mines);

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    const middle = (n - 1) / 2;
    const distance = tiles.map(({ cell }) => Math.hypot(Math.floor(cell / n) - middle, (cell % n) - middle) / n);

    // A seed and two little leaves for every mine.
    const seedMaterial = new MeshBasicMaterial({ color: dark ? 0xf7c76b : 0xe0a21a });
    const seeds = new InstancedMesh(new SphereGeometry(1, 16, 12), seedMaterial, Math.max(mines.length, 1));
    seeds.count = mines.length;
    const leaves = new InstancedMesh(
      new ConeGeometry(1, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      new MeshLambertMaterial({ color: dark ? 0x6ee7b7 : 0x22a06b }),
      Math.max(mines.length * 2, 1),
    );
    leaves.count = mines.length * 2;
    stage.board.add(seeds, leaves);
    const glow = glowPoints(mines.length, palette(dark).glow, s * 0.9, dark);
    stage.board.add(glow.points);
    const dummy = new Object3D();

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.85, 0.4 * Math.sin((t - 1.3) * 0.85) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      const settle = 1 - smooth(5.0, 5.8, t);

      tiles.forEach((tile, i) => {
        const d = distance[i];
        if (!mineSet.has(tile.cell)) {
          // The cleared field: a ripple running out from the middle.
          const ripple = Math.max(0, Math.sin(t * 4.2 - d * 14)) * envelope(1.0, 1.6, 3.9, 4.6, t);
          tile.lift(s * (0.1 + 0.28 * ripple) * backOut(clamp01((t - 0.3) / 0.6)) * settle);
          return;
        }
        // Covered squares: lift, flip over and shrink away.
        const at = 1.3 + d * 1.2;
        tile.lift(s * 0.45 * backOut(clamp01((t - 0.4) / 0.6)) + s * 0.6 * smooth(at, at + 0.8, t));
        tile.group.rotation.y = Math.PI * smooth(at, at + 0.7, t);
        tile.group.scale.setScalar(Math.max(1 - smooth(at + 0.4, at + 0.9, t), 0.001));
      });

      mines.forEach((cell, k) => {
        const tile = tiles[cell];
        const d = distance[cell];
        const grow = backOut(clamp01((t - (2.0 + d * 1.2)) / 0.6)) * settle;
        const z = s * 0.12 + s * 0.25 * grow;
        dummy.position.set(tile.x, tile.y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(s * 0.16 * grow, 0.001));
        dummy.updateMatrix();
        seeds.setMatrixAt(k, dummy.matrix);
        // Two leaves sprouting from the seed.
        for (const side of [-1, 1]) {
          dummy.position.set(tile.x, tile.y, z + s * 0.08 * grow);
          dummy.rotation.set(0, side * 0.7, 0);
          dummy.scale.set(s * 0.06 * grow + 0.001, s * 0.06 * grow + 0.001, s * 0.32 * grow + 0.001);
          dummy.updateMatrix();
          leaves.setMatrixAt(k * 2 + (side + 1) / 2, dummy.matrix);
        }
        glow.set(k, tile.x, tile.y, z + 2);
      });
      seeds.instanceMatrix.needsUpdate = true;
      leaves.instanceMatrix.needsUpdate = true;
      glow.commit(t, envelope(2.1, 2.8, 4.8, 5.5, t));
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
