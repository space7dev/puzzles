import { MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace, Texture, Vector3 } from "three";
import type { SolveFinish } from "../types/finish";
import { makeTile } from "./grid";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Sliding Picture: the picture's tiles lift in a wave and each turns right
 * over and back, then the missing last tile drops in from above and the
 * picture is whole.
 */
export const DURATION = 6.9;

const DIAGONAL = new Vector3(1, 1, 0).normalize();

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "slide" }>) {
  const { size: n, src } = finish;
  const stage = createStage(container, n);
  let stopped = false;
  const image = new Image();
  image.src = src;
  void image.decode().then(() => {
    if (stopped) return;
    const texture = new Texture(image);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    const top = new MeshBasicMaterial({ map: texture });
    const hue = cssColor(styleOf(container, "--hue"), "#f472b6");
    const side = new MeshLambertMaterial({ color: hue.clone().multiplyScalar(0.7) });
    const origin = container.getBoundingClientRect();
    const w = origin.width / n;
    const h = origin.height / n;
    const last = n * n - 1;
    // The board stretches the picture over the square, so each tile shows its square of it.
    const tiles = Array.from({ length: n * n }, (_, cell) => {
      const row = Math.floor(cell / n);
      const col = cell % n;
      return makeTile(stage, origin, { left: origin.left + col * w, top: origin.top + row * h, width: w, height: h }, top, side, [
        col / n,
        (col + 1) / n,
        1 - row / n,
        1 - (row + 1) / n,
      ]);
    });
    const s = Math.min(w, h);

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.8, 0.35 * Math.sin((t - 1.3) * 0.9) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      tiles.forEach((tile, cell) => {
        const wave = (Math.floor(cell / n) + (cell % n)) / (2 * n);
        if (cell === last) {
          // The missing tile: drops in from above once the others have turned.
          const drop = backOut(clamp01((t - 3.5) / 0.7));
          tile.lift(s * 0.3 * (1 - smooth(4.6, 5.4, t)));
          tile.group.position.z += s * 5 * (1 - drop);
          tile.group.scale.setScalar(Math.max(drop, 0.001));
          return;
        }
        const rise = backOut(clamp01((t - 0.3 - wave * 0.8) / 0.5)) * (1 - smooth(4.6 + wave * 0.5, 5.4 + wave * 0.5, t));
        tile.lift(s * 0.3 * rise);
        // One full turn about the tile's diagonal, in a wave across the board.
        tile.group.quaternion.setFromAxisAngle(DIAGONAL, Math.PI * 2 * smooth(1.2 + wave * 1.4, 2.1 + wave * 1.4, t));
      });
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
