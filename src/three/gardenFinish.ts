import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { isDarkTheme } from "../lib/theme";
import type { SolveFinish } from "../types/finish";
import { between, fillColors, glowMaterial, palette, petalGeometry } from "./shared";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Garden Plots: the garden grows. Every planted flower grows up on a
 * swaying stem with two leaves and opens a little, the beds' borders rise
 * into low walls, grass sprouts here and there, and pollen drifts up.
 * Then it all sinks back into the flat board.
 */
export const DURATION = 7;

const Z = new Vector3(0, 0, 1);
const Y = new Vector3(0, 1, 0);

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "garden" }>) {
  const { size: n, flowers } = finish;
  const dark = isDarkTheme();
  const stage = createStage(container, n);
  const s = Math.min(stage.cellW, stage.cellH);
  const boardElement = container.closest(".garden-board");
  const cellElements = new Map(
    [...(boardElement?.querySelectorAll<HTMLElement>(".garden-cell[data-cell]") ?? [])].map((element) => [
      Number(element.dataset.cell),
      element,
    ]),
  );
  const petalColor = cssColor(styleOf(boardElement, "--petal"), "#f2958a");
  const heartColor = cssColor(styleOf(boardElement, "--heart"), "#f5cf6a");
  const edgeColor = cssColor(styleOf(boardElement, "--edge"), "#c7d0ea");
  const stemColor = new Color(dark ? "#3f9e5a" : "#3a8a4c");
  const leafColor = new Color(dark ? "#5cc27a" : "#4fa864");
  const dummy = new Object3D();

  // ---------- The beds, lying flat ----------
  const tiles = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial(), n * n);
  for (let cell = 0; cell < n * n; cell++) {
    dummy.position.copy(stage.at(cell)).setZ(-0.5);
    dummy.scale.set(stage.cellW, stage.cellH, 1);
    dummy.updateMatrix();
    tiles.setMatrixAt(cell, dummy.matrix);
    tiles.setColorAt(cell, cssColor(styleOf(cellElements.get(cell), "background-color"), "#2c3f6e"));
  }
  stage.board.add(tiles);

  // ---------- Bed borders, which rise into low walls ----------
  const walls: { x: number; y: number; w: number; h: number }[] = [];
  const thick = Math.max(s * 0.06, 2.5);
  for (const [cell, element] of cellElements) {
    const p = stage.at(cell);
    if (element.classList.contains("edge-right")) walls.push({ x: p.x + stage.cellW / 2, y: p.y, w: thick, h: stage.cellH });
    if (element.classList.contains("edge-bottom")) walls.push({ x: p.x, y: p.y - stage.cellH / 2, w: stage.cellW, h: thick });
  }
  const wallSide = new MeshLambertMaterial({ color: edgeColor });
  const wallTop = new MeshBasicMaterial({ color: edgeColor });
  const wallMesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1).translate(0, 0, 0.5),
    [wallSide, wallSide, wallSide, wallSide, wallTop, wallSide],
    Math.max(walls.length, 1),
  );
  wallMesh.count = walls.length;
  stage.board.add(wallMesh);

  // ---------- Flowers ----------
  const F = s * 0.7;
  const flowerCells = flowers.map((col, row) => row * n + col);
  const stems = new InstancedMesh(
    new CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5),
    new MeshLambertMaterial({ color: stemColor }),
    flowerCells.length,
  );
  const leaves = new InstancedMesh(
    petalGeometry().translate(0, 0.5, 0),
    new MeshLambertMaterial({ color: leafColor, side: DoubleSide }),
    flowerCells.length * 2,
  );
  const petals = new InstancedMesh(
    petalGeometry(),
    new MeshLambertMaterial({ color: petalColor, side: DoubleSide }),
    flowerCells.length * 5,
  );
  // The heart stays flat-coloured, as on the board.
  const hearts = new InstancedMesh(new SphereGeometry(1, 16, 12), new MeshBasicMaterial({ color: heartColor }), flowerCells.length);
  stage.board.add(stems, leaves, petals, hearts);
  const phases = flowerCells.map(() => between(0, Math.PI * 2));

  // ---------- Grass, on some empty squares ----------
  const blades: { base: Vector3; lean: Quaternion; height: number; delay: number }[] = [];
  const taken = new Set(flowerCells);
  for (let cell = 0; cell < n * n; cell++) {
    if (taken.has(cell) || Math.random() > 0.38) continue;
    const centre = stage.at(cell).add(new Vector3(between(-0.22, 0.22) * s, between(-0.22, 0.22) * s, 0));
    const delay = between(0.7, 1.6);
    for (let i = 0; i < 3; i++) {
      const angle = between(0, Math.PI * 2);
      const lean = new Vector3(Math.cos(angle) * 0.35, Math.sin(angle) * 0.35, 1).normalize();
      blades.push({
        base: centre.clone().add(new Vector3(between(-0.06, 0.06) * s, between(-0.06, 0.06) * s, 0)),
        lean: new Quaternion().setFromUnitVectors(Z, lean),
        height: between(0.2, 0.36) * s,
        delay,
      });
    }
  }
  const grass = new InstancedMesh(
    new ConeGeometry(1, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5),
    new MeshLambertMaterial(),
    Math.max(blades.length, 1),
  );
  grass.count = blades.length;
  const greens = ["#4fb36b", "#6fca7f", "#3f9e5a", "#86d68e"].map((hex) => new Color(hex));
  blades.forEach((_, i) => grass.setColorAt(i, greens[i % greens.length]));
  stage.board.add(grass);

  // ---------- Pollen ----------
  const pollenCount = flowerCells.length * 3;
  const pollenPositions = new Float32Array(pollenCount * 3);
  const pollenPhases = new Float32Array(pollenCount).map(() => Math.random());
  const pollenSizes = new Float32Array(pollenCount).map(() => between(0.6, 1.2));
  const pollenColors = new Float32Array(pollenCount * 3);
  fillColors(pollenColors, palette(dark).glow, pollenCount);
  const pollenGeometry = new BufferGeometry();
  pollenGeometry.setAttribute("position", new BufferAttribute(pollenPositions, 3));
  pollenGeometry.setAttribute("aPhase", new BufferAttribute(pollenPhases, 1));
  pollenGeometry.setAttribute("aSize", new BufferAttribute(pollenSizes, 1));
  pollenGeometry.setAttribute("aColor", new BufferAttribute(pollenColors, 3));
  const glow = glowMaterial(dark);
  glow.uniforms.uCameraZ.value = 1e7;
  glow.uniforms.uSize.value = 3000 * s * 0.32;
  glow.uniforms.uPixelRatio.value = window.devicePixelRatio || 1;
  const pollen = new Points(pollenGeometry, glow);
  pollen.frustumCulled = false;
  stage.board.add(pollen);
  const drift = Array.from({ length: pollenCount }, () => new Vector3(between(-0.35, 0.35) * s, between(-0.35, 0.35) * s, 0));

  // ---------- Frames ----------
  const base = new Vector3();
  const head = new Vector3();
  const stemVector = new Vector3();
  const turn = new Quaternion();
  const cup = new Quaternion();
  const out = new Vector3();

  stage.play(DURATION, (t) => {
    stage.pose(smooth(0.3, 1.3, t) - smooth(5.3, 6.3, t), 0.95, 0.32 * Math.sin((t - 1.3) * 0.9) * envelope(1.3, 2.1, 4.5, 5.3, t));
    stage.curtain(smooth(0.2, 0.8, t) - smooth(6.0, 6.5, t));
    stage.fade(1 - smooth(6.3, 6.9, t));

    const wallRise = envelope(0.4, 1.2, 5.1, 6.0, t);
    walls.forEach((wall, i) => {
      dummy.position.set(wall.x, wall.y, 0);
      dummy.quaternion.identity();
      dummy.scale.set(wall.w, wall.h, Math.max(s * 0.14 * wallRise, 0.5));
      dummy.updateMatrix();
      wallMesh.setMatrixAt(i, dummy.matrix);
    });
    wallMesh.instanceMatrix.needsUpdate = true;

    flowerCells.forEach((cell, i) => {
      const row = Math.floor(cell / n);
      const grow = backOut(clamp01((t - 0.45 - (row / n) * 0.6) / 1.0)) * (1 - smooth(5.0, 5.9, t));
      const sway = grow * envelope(1.0, 1.8, 4.6, 5.4, t);
      base.copy(stage.at(cell));
      head.set(
        base.x + Math.sin(t * 1.7 + phases[i]) * s * 0.08 * sway,
        base.y + Math.cos(t * 1.3 + phases[i]) * s * 0.05 * sway,
        s * 1.25 * grow + 1,
      );
      // Stem from the bed to the flower's head, leaning with it.
      stemVector.subVectors(head, base);
      const length = stemVector.length();
      dummy.position.copy(base);
      dummy.quaternion.setFromUnitVectors(Z, stemVector.normalize());
      dummy.scale.set(s * 0.05 * Math.min(grow * 3, 1), s * 0.05 * Math.min(grow * 3, 1), Math.max(length, 0.01));
      dummy.updateMatrix();
      stems.setMatrixAt(i, dummy.matrix);

      // Two leaves partway up.
      for (const side of [-1, 1]) {
        dummy.position.copy(base).lerp(head, 0.42);
        dummy.quaternion.setFromUnitVectors(Y, out.set(side * 0.85, 0.15, 0.7).normalize());
        const leaf = Math.max(grow, 0.001);
        dummy.scale.set(s * 0.22 * leaf, s * 0.42 * leaf, s * 0.2 * leaf);
        dummy.updateMatrix();
        leaves.setMatrixAt(i * 2 + (side + 1) / 2, dummy.matrix);
      }

      // Five petals round the heart; flat at first (like the board), cupping as it grows.
      const scale = 1 + 0.3 * grow;
      for (let k = 0; k < 5; k++) {
        const angle = (k * 2 * Math.PI) / 5;
        turn.setFromAxisAngle(Z, -angle);
        cup.setFromAxisAngle(out.set(1, 0, 0), 0.45 * grow);
        dummy.quaternion.copy(turn).multiply(cup);
        dummy.position.copy(head).add(out.set(Math.sin(angle), Math.cos(angle), 0).multiplyScalar(0.225 * F * scale));
        dummy.scale.set((0.3 * F * scale) / 0.8, 0.417 * F * scale, 0.3 * F * scale);
        dummy.updateMatrix();
        petals.setMatrixAt(i * 5 + k, dummy.matrix);
      }
      dummy.position.copy(head).setZ(head.z + 0.6);
      dummy.quaternion.identity();
      dummy.scale.set(0.13 * F * scale, 0.13 * F * scale, 0.05 * F * scale);
      dummy.updateMatrix();
      hearts.setMatrixAt(i, dummy.matrix);

      // Pollen rising from the flower, round and round.
      for (let k = 0; k < 3; k++) {
        const index = i * 3 + k;
        const climb = (t * 0.28 + pollenPhases[index]) % 1;
        pollenPositions.set(
          [head.x + drift[index].x, head.y + drift[index].y, head.z + s * (0.15 + climb * 0.9)],
          index * 3,
        );
      }
    });
    for (const mesh of [stems, leaves, petals, hearts]) mesh.instanceMatrix.needsUpdate = true;
    pollenGeometry.attributes.position.needsUpdate = true;
    glow.uniforms.uTime.value = t;
    glow.uniforms.uOpacity.value = envelope(2.0, 2.7, 4.7, 5.3, t);

    blades.forEach((blade, i) => {
      const sprout = backOut(clamp01((t - blade.delay) / 0.7)) * (1 - smooth(4.9, 5.7, t));
      dummy.position.copy(blade.base);
      dummy.quaternion.copy(blade.lean);
      dummy.scale.set(s * 0.03, s * 0.03, Math.max(blade.height * sprout, 0.001));
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    });
    grass.instanceMatrix.needsUpdate = true;
  });

  return () => stage.dispose();
}
