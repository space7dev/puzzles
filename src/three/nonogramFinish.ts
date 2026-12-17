import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import type { SolveFinish } from "../types/finish";
import { backOut, clamp01, createStage, cssColor, envelope, frameColor, smooth, styleOf } from "./stage";

/**
 * Nonogram: the drawn picture comes to life. Every filled square rises as a
 * block in a wave across the board, the board tilts back and turns slowly,
 * then it all sinks flat again. A picture puzzle's squares take the photo's
 * colours on the way, so the pixel picture becomes a little 3D mosaic of it.
 */
export const DURATION = 7;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "nonogram" }>) {
  const { size: n, solution } = finish;
  const stage = createStage(container, n);
  const boardElement = container.closest(".nonogram-board");
  const cellElements = new Map(
    [...(boardElement?.querySelectorAll<HTMLElement>(".nonogram-cell[data-cell]") ?? [])].map((element) => [
      Number(element.dataset.cell),
      element,
    ]),
  );
  const empty = `#${frameColor().getHexString()}`;
  const ink = styleOf(document.documentElement, "--theme-text") || "#eef1f8";
  /** Each square as it looks now. */
  const flat = solution.map((filled, cell) => cssColor(styleOf(cellElements.get(cell), "background-color"), filled ? ink : empty));

  // A random puzzle's blocks turn from the ink colour to the puzzle's colour
  // and the brand colour, corner to corner.
  const hue = cssColor(styleOf(container, "--hue"), "#2dd4bf");
  const brand = cssColor(styleOf(document.documentElement, "--theme-brand"), "#8b9cff");
  let target = solution.map((filled, cell) => {
    if (!filled) return flat[cell];
    const row = Math.floor(cell / n);
    const col = cell % n;
    return new Color().lerpColors(hue, brand, (row + col) / Math.max(2 * n - 2, 1));
  });
  let pictureTiles = false;
  if (finish.pictureSrc)
    void photoColors(finish.pictureSrc, n)
      .then((colors) => {
        target = colors;
        pictureTiles = true;
      })
      .catch(() => {
        /* Keep the puzzle's own colours. */
      });

  // ---------- The board's squares, lying flat ----------
  const tiles = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial(), n * n);
  const dummy = new Object3D();
  for (let cell = 0; cell < n * n; cell++) {
    dummy.position.copy(stage.at(cell)).setZ(-0.5);
    dummy.scale.set(stage.cellW, stage.cellH, 1);
    dummy.updateMatrix();
    tiles.setMatrixAt(cell, dummy.matrix);
    tiles.setColorAt(cell, flat[cell]);
  }
  stage.board.add(tiles);

  // ---------- Blocks for the filled squares ----------
  const filled = solution.flatMap((isFilled, cell) => (isFilled ? [cell] : []));
  const blockGeometry = new BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
  const side = new MeshLambertMaterial();
  // Tops are unlit, so at the start they're exactly the board's colour.
  const top = new MeshBasicMaterial();
  const blocks = new InstancedMesh(blockGeometry, [side, side, side, side, top, side], Math.max(filled.length, 1));
  blocks.count = filled.length;
  stage.board.add(blocks);

  const depth = Math.min(stage.cellW, stage.cellH) * 0.9;
  const color = new Color();
  const dim = new Color();

  stage.play(DURATION, (t) => {
    stage.pose(smooth(0.35, 1.35, t) - smooth(5.1, 6.1, t), 0.9, 0.55 * Math.sin((t - 1.35) * 0.95) * envelope(1.35, 2.2, 4.4, 5.3, t));
    stage.curtain(smooth(0.2, 0.8, t) - smooth(6.0, 6.5, t));
    stage.fade(1 - smooth(6.3, 6.9, t));
    const tint = envelope(0.9, 2.0, 4.9, 5.8, t);

    filled.forEach((cell, k) => {
      const wave = (Math.floor(cell / n) + (cell % n)) / (2 * n);
      const rise = backOut(clamp01((t - 0.3 - wave * 0.8) / 0.55)) * (1 - smooth(5.0 + wave * 0.5, 5.8 + wave * 0.5, t));
      const bob = 1 + Math.sin(t * 2.4 - wave * 9) * 0.14 * envelope(1.4, 2.0, 4.6, 5.2, t);
      dummy.position.copy(stage.at(cell));
      dummy.scale.set(stage.cellW * 0.96, stage.cellH * 0.96, Math.max(depth * rise * bob, 0.5));
      dummy.updateMatrix();
      blocks.setMatrixAt(k, dummy.matrix);
      blocks.setColorAt(k, color.lerpColors(flat[cell], target[cell], tint));
    });
    blocks.instanceMatrix.needsUpdate = true;
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;

    // A picture puzzle's empty squares show the rest of the photo, dimmed.
    if (pictureTiles) {
      for (let cell = 0; cell < n * n; cell++)
        if (!solution[cell]) tiles.setColorAt(cell, color.lerpColors(flat[cell], dim.copy(target[cell]).multiplyScalar(0.5), tint));
      if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
    }
  });

  return () => stage.dispose();
}

/** The photo's average colour in each square (centre-cropped, as the puzzle was made). */
async function photoColors(src: string, n: number): Promise<Color[]> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = 4;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n * scale;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No canvas");
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  context.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return Array.from({ length: n * n }, (_, cell) => {
    const row = Math.floor(cell / n);
    const col = cell % n;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let y = 0; y < scale; y++)
      for (let x = 0; x < scale; x++) {
        const i = ((row * scale + y) * canvas.width + col * scale + x) * 4;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
    const count = scale * scale * 255;
    return new Color().setRGB(r / count, g / count, b / count, SRGBColorSpace);
  });
}
