import {
  AdditiveBlending,
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { createTiles, squaresOf } from "./grid";
import { glowPoints } from "./shared";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Lamplight: night falls on the board, the walls rise, the lamps float up
 * as glowing orbs, and their light spreads along each row and column until
 * it meets a wall, which is the puzzle's own rule, seen at last.
 */
export const DURATION = 6.9;

const STEPS = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
] as const;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "light" }>) {
  const { size: n, lamps } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  const gold = cssColor(styleOf(document.documentElement, "--theme-gold"), "#f7c76b");
  const lampColor = dark ? gold : cssColor("#ffb52e", "#ffb52e");

  let stopped = false;
  void createTiles(stage, container, squaresOf(container)).then((tiles) => {
    if (stopped || !tiles.length) return;
    const s = tiles[0].w;
    const wall = tiles.map((tile) => tile.element.matches(".light-wall"));

    // Night: a dark veil over the floor (the walls rise through it).
    const night = new Mesh(
      new PlaneGeometry(stage.width, stage.height),
      new MeshBasicMaterial({ color: 0x050814, transparent: true, opacity: 0, depthWrite: false }),
    );
    night.position.z = 1.2;
    stage.board.add(night);

    // A beam from each lamp in each direction, as far as the light reaches.
    const beamTexture = beamPicture();
    const beams = lamps.flatMap((lamp, i) =>
      STEPS.map(([dRow, dCol]) => {
        let row = Math.floor(lamp / n);
        let col = lamp % n;
        let reach = 0;
        while (true) {
          row += dRow;
          col += dCol;
          if (row < 0 || col < 0 || row >= n || col >= n || wall[row * n + col]) break;
          reach++;
        }
        const material = new MeshBasicMaterial({
          map: beamTexture,
          color: lampColor,
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
        });
        const beam = new Mesh(new PlaneGeometry(1, 1).translate(0.5, 0, 0), material);
        beam.position.set(tiles[lamp].x, tiles[lamp].y, 1.6);
        beam.rotation.z = Math.atan2(-dRow, dCol);
        stage.board.add(beam);
        return { beam, material, length: (reach + 0.5) * s, start: 1.6 + i * 0.12 };
      }),
    );

    // The lamps: a small bright bulb and a big soft glow.
    const bulb = new SphereGeometry(s * 0.14, 20, 14);
    const bulbMaterial = new MeshBasicMaterial({ color: lampColor.clone().lerp(cssColor("#ffffff", "#ffffff"), 0.5) });
    const bulbs = lamps.map(() => {
      const mesh = new Mesh(bulb, bulbMaterial);
      stage.board.add(mesh);
      return mesh;
    });
    const glow = glowPoints(lamps.length, [`#${lampColor.getHexString()}`], s * 1.1, true);
    stage.board.add(glow.points);

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.9, 0.4 * Math.sin((t - 1.3) * 0.8) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      (night.material as MeshBasicMaterial).opacity = (dark ? 0.6 : 0.42) * envelope(0.6, 1.5, 4.9, 5.7, t);

      const rise = backOut(clamp01((t - 0.4) / 0.7)) * (1 - smooth(5.0, 5.8, t));
      tiles.forEach((tile, cell) => tile.lift(wall[cell] ? s * 0.7 * rise : 0.5));

      const lift = backOut(clamp01((t - 1.0) / 0.7)) * (1 - smooth(4.9, 5.7, t));
      lamps.forEach((lamp, i) => {
        const pulse = 1 + 0.08 * Math.sin(t * 5 + i);
        bulbs[i].position.set(tiles[lamp].x, tiles[lamp].y, s * 0.45 * lift + 2);
        bulbs[i].scale.setScalar(Math.max(lift * pulse, 0.001));
        glow.set(i, tiles[lamp].x, tiles[lamp].y, s * 0.45 * lift + 3);
      });
      glow.commit(t, envelope(1.0, 1.6, 4.9, 5.6, t));

      for (const { beam, material, length, start } of beams) {
        const spread = smooth(start, start + 0.8, t);
        beam.scale.set(Math.max(length * spread, 0.01), s * 0.62, 1);
        material.opacity = 0.85 * envelope(start, start + 0.3, 4.8, 5.6, t);
      }
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}

/** A soft beam: bright along its middle, fading to the sides and toward its far end. */
function beamPicture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 32;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(64, 32);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 64; x++) {
      const across = 1 - Math.abs(y / 31 - 0.5) * 2;
      const alpha = across ** 1.6 * (1 - (x / 63) * 0.55);
      const i = (y * 64 + x) * 4;
      image.data.set([255, 255, 255, Math.round(alpha * 255)], i);
    }
  context.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}
