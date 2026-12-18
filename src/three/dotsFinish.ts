import { BoxGeometry, Color, InstancedMesh, MeshLambertMaterial, Object3D, SphereGeometry, Vector3 } from "three";
import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { glowPoints } from "./shared";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Link the Dots: every finished line lifts off the board as a ribbon in its
 * own colour, rippling along its length, with a light running along it and
 * its two dots riding at the ends. Then the ribbons lie back down.
 */
export const DURATION = 6.9;

const X = new Vector3(1, 0, 0);

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "dots" }>) {
  const { size: n, paths } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  const lines = paths.filter((path) => path.length > 1);

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    const board = container.closest(".celebration-effect")?.parentElement ?? null;
    const colours = paths.map((_, pair) => cssColor(styleOf(board, `--pair-${pair % 11}`), "#8b9cff"));
    const width = (parseFloat(styleOf(board?.querySelector(".dots-line"), "stroke-width")) || 0.3) * s;

    const segmentCount = lines.reduce((sum, path) => sum + path.length - 1, 0);
    const jointCount = lines.reduce((sum, path) => sum + path.length, 0);
    const segments = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshLambertMaterial(), Math.max(segmentCount, 1));
    const joints = new InstancedMesh(new SphereGeometry(0.5, 16, 12), new MeshLambertMaterial(), Math.max(jointCount, 1));
    const ends = new InstancedMesh(new SphereGeometry(1, 24, 16), new MeshLambertMaterial(), Math.max(lines.length * 2, 1));
    segments.count = segmentCount;
    joints.count = jointCount;
    ends.count = lines.length * 2;
    stage.board.add(segments, joints, ends);
    const runners = glowPoints(lines.length, ["#ffffff"], s * 0.6, dark);
    stage.board.add(runners.points);

    // Colours never change: set them once.
    let segment = 0;
    let joint = 0;
    lines.forEach((path, line) => {
      const colour = colours[paths.indexOf(path)] ?? new Color("#8b9cff");
      for (let k = 0; k < path.length; k++) {
        joints.setColorAt(joint++, colour);
        if (k) segments.setColorAt(segment++, colour);
      }
      ends.setColorAt(line * 2, colour);
      ends.setColorAt(line * 2 + 1, colour);
    });

    const dummy = new Object3D();
    const points: Vector3[] = [];
    const direction = new Vector3();

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.85, 0.4 * Math.sin((t - 1.3) * 0.85) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      for (const tile of tiles) tile.lift(0.5);

      segment = 0;
      joint = 0;
      lines.forEach((path, line) => {
        const lift = backOut(clamp01((t - 0.5 - line * 0.12) / 0.8)) * (1 - smooth(4.8, 5.6, t));
        points.length = 0;
        path.forEach((cell, k) => {
          const ripple = 0.75 + 0.25 * Math.sin(t * 3 - k * 0.7 + line);
          points.push(new Vector3(tiles[cell].x, tiles[cell].y, 1.2 + s * 0.9 * lift * ripple));
        });
        points.forEach((point, k) => {
          dummy.position.copy(point);
          dummy.quaternion.identity();
          dummy.scale.setScalar(width);
          dummy.updateMatrix();
          joints.setMatrixAt(joint++, dummy.matrix);
          if (!k) return;
          const from = points[k - 1];
          direction.subVectors(point, from);
          dummy.position.copy(from).add(point).multiplyScalar(0.5);
          dummy.quaternion.setFromUnitVectors(X, direction.clone().normalize());
          dummy.scale.set(direction.length(), width, width * 0.7);
          dummy.updateMatrix();
          segments.setMatrixAt(segment++, dummy.matrix);
        });
        // The dots ride on the ribbon's ends.
        [points[0], points[points.length - 1]].forEach((point, end) => {
          dummy.position.copy(point);
          dummy.quaternion.identity();
          dummy.scale.setScalar(s * 0.34);
          dummy.updateMatrix();
          ends.setMatrixAt(line * 2 + end, dummy.matrix);
        });
        // A light running along the ribbon, end to end and back.
        const along = (Math.sin(t * 1.6 + line) * 0.5 + 0.5) * (points.length - 1);
        const a = points[Math.floor(along)];
        const b = points[Math.min(Math.ceil(along), points.length - 1)];
        const f = along - Math.floor(along);
        runners.set(line, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f + width);
      });
      segments.instanceMatrix.needsUpdate = true;
      joints.instanceMatrix.needsUpdate = true;
      ends.instanceMatrix.needsUpdate = true;
      runners.commit(t, envelope(1.4, 2.0, 4.4, 5.0, t));
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
