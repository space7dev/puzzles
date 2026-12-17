import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  SRGBColorSpace,
  Vector3,
} from "three";
import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { between, fillColors, glowMaterial, palette } from "./shared";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Number Bridges: the islands rise out of the water with their bridges, a
 * few sparkles glint on the water, and the view circles the board before
 * it all settles back. Each island keeps its number on top, drawn as on the board.
 */
export const DURATION = 7;

/** Island and ring sizes, in squares (as in BridgesBoard and bridges.css). */
const RADIUS = 0.38;
const RING = 0.06;
const OUTER = RADIUS + RING / 2;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "bridges" }>) {
  const { size: n, islands, bridges } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  const s = Math.min(stage.cellW, stage.cellH);
  const boardElement = container.closest(".bridges-board");
  const circle = boardElement?.querySelector(".bridges-island circle");
  const label = boardElement?.querySelector(".bridges-island text");
  const water = cssColor(styleOf(boardElement, "background-color"), dark ? "#18233a" : "#eef3fb");
  const fill = cssColor(styleOf(circle, "fill"), "#67cdf5");
  const rim = cssColor(styleOf(circle, "stroke"), "#67cdf5");
  const ink = cssColor(styleOf(label, "fill"), "#161d31");
  const plankColor = cssColor(styleOf(boardElement?.querySelector(".bridges-bridge line"), "stroke"), "#eef1f8");
  const dummy = new Object3D();

  // ---------- Water ----------
  const sea = new Mesh(new PlaneGeometry(stage.width, stage.height), new MeshBasicMaterial({ color: water }));
  sea.position.z = -0.5;
  stage.board.add(sea);

  // ---------- Islands ----------
  const islandHeight = s * 0.5;
  const sideColor = new Color().lerpColors(fill, rim, 0.5).multiplyScalar(0.85);
  const rocks = new InstancedMesh(
    new CylinderGeometry(1, 1.1, 1, 40).rotateX(Math.PI / 2).translate(0, 0, 0.5),
    new MeshLambertMaterial({ color: sideColor }),
    islands.length,
  );
  stage.board.add(rocks);
  // The tops: the board's island (ring, fill and number), one texture per number.
  const font = `${styleOf(label, "font-weight") || "700"} 1px ${styleOf(label, "font-family") || "sans-serif"}`;
  const tops = new Map<number, MeshBasicMaterial>();
  const topGeometry = new CircleGeometry(OUTER * s, 48);
  const capOf = (count: number) => {
    let material = tops.get(count);
    if (!material) {
      material = new MeshBasicMaterial({ map: islandTexture(count, font, fill, rim, ink), transparent: true });
      tops.set(count, material);
    }
    return material;
  };
  const caps = islands.map(({ count }) => {
    const cap = new Mesh(topGeometry, capOf(count));
    stage.board.add(cap);
    return cap;
  });
  const centres = islands.map(({ cell }) => stage.at(cell));
  const delays = islands.map((_, i) => 0.35 + (i / Math.max(islands.length, 1)) * 0.5);

  // ---------- Bridges ----------
  type Plank = { a: number; b: number; offset: number };
  const planks: Plank[] = bridges.flatMap(({ a, b, count }) =>
    (count === 2 ? [-0.11, 0.11] : [0]).map((offset) => ({ a, b, offset })),
  );
  const plankSide = new MeshLambertMaterial({ color: plankColor });
  const plankTop = new MeshBasicMaterial({ color: plankColor });
  const plankMesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1).translate(0, 0, 0.5),
    [plankSide, plankSide, plankSide, plankSide, plankTop, plankSide],
    Math.max(planks.length, 1),
  );
  plankMesh.count = planks.length;
  stage.board.add(plankMesh);

  // ---------- Glints on the water ----------
  const glints = Math.round(n * n * 0.35);
  const glintPositions = new Float32Array(glints * 3);
  for (let i = 0; i < glints; i++)
    glintPositions.set([between(-0.48, 0.48) * stage.width, between(-0.48, 0.48) * stage.height, 1], i * 3);
  const glintColors = new Float32Array(glints * 3);
  fillColors(glintColors, [...palette(dark).glow, `#${fill.getHexString()}`], glints);
  const glintGeometry = new BufferGeometry();
  glintGeometry.setAttribute("position", new BufferAttribute(glintPositions, 3));
  glintGeometry.setAttribute("aPhase", new BufferAttribute(new Float32Array(glints).map(() => Math.random()), 1));
  glintGeometry.setAttribute("aSize", new BufferAttribute(new Float32Array(glints).map(() => between(0.5, 1.1)), 1));
  glintGeometry.setAttribute("aColor", new BufferAttribute(glintColors, 3));
  const glow = glowMaterial(dark);
  glow.uniforms.uCameraZ.value = 1e7;
  glow.uniforms.uSize.value = 3000 * s * 0.3;
  glow.uniforms.uPixelRatio.value = window.devicePixelRatio || 1;
  const sparkle = new Points(glintGeometry, glow);
  sparkle.frustumCulled = false;
  stage.board.add(sparkle);

  // ---------- Frames ----------
  const rise = islands.map(() => 0);
  const from = new Vector3();
  const to = new Vector3();
  const across = new Vector3();

  stage.play(DURATION, (t) => {
    stage.pose(smooth(0.4, 1.4, t) - smooth(5.2, 6.2, t), 0.9, 0.75 * Math.sin((t - 1.4) * 0.75) * envelope(1.4, 2.3, 4.4, 5.3, t));
    stage.curtain(smooth(0.2, 0.8, t) - smooth(6.0, 6.5, t));
    stage.fade(1 - smooth(6.3, 6.9, t));
    const sink = 1 - smooth(5.1, 5.9, t);

    islands.forEach((_, i) => {
      rise[i] = backOut(clamp01((t - delays[i]) / 0.7)) * sink;
      const height = Math.max(islandHeight * rise[i], 0.5);
      dummy.position.copy(centres[i]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(OUTER * s, OUTER * s, height);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      caps[i].position.copy(centres[i]).setZ(height + 0.4);
    });
    rocks.instanceMatrix.needsUpdate = true;

    // Each bridge spans its two islands, at the lower one's height.
    planks.forEach(({ a, b, offset }, k) => {
      from.copy(centres[a]);
      to.copy(centres[b]);
      const horizontal = Math.abs(to.y - from.y) < 1;
      across.set(horizontal ? 0 : offset * s, horizontal ? offset * s : 0, 0);
      const length = from.distanceTo(to) - 2 * OUTER * s * 0.6;
      const height = Math.max(islandHeight * Math.min(rise[a], rise[b]) * 0.82, 0.3);
      dummy.position.copy(from).add(to).multiplyScalar(0.5).add(across);
      dummy.position.z = height - s * 0.06 * Math.min(rise[a], rise[b]);
      dummy.rotation.set(0, 0, horizontal ? 0 : Math.PI / 2);
      dummy.scale.set(Math.max(length, 1), 0.075 * s, Math.max(s * 0.06 * Math.min(rise[a], rise[b]), 0.3));
      dummy.updateMatrix();
      plankMesh.setMatrixAt(k, dummy.matrix);
    });
    plankMesh.instanceMatrix.needsUpdate = true;

    glow.uniforms.uTime.value = t * 2.2;
    glow.uniforms.uOpacity.value = envelope(1.2, 2.0, 4.6, 5.3, t) * 0.9;
  });

  return () => stage.dispose();
}

/** An island's top as on the board: the filled circle, its ring and its number. */
function islandTexture(count: number, font: string, fill: Color, rim: Color, ink: Color) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const unit = size / 2 / OUTER; // pixels per square
  context.beginPath();
  context.arc(size / 2, size / 2, RADIUS * unit, 0, Math.PI * 2);
  context.fillStyle = `#${fill.getHexString()}`;
  context.fill();
  context.lineWidth = RING * unit;
  context.strokeStyle = `#${rim.getHexString()}`;
  context.stroke();
  context.fillStyle = `#${ink.getHexString()}`;
  context.font = font.replace("1px", `${(0.42 * unit).toFixed(1)}px`);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(String(count), size / 2, size / 2 + unit * 0.02);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
