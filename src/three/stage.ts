import {
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  OrthographicCamera,
  Scene,
  Vector3,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { createRenderer, disposeRenderer } from "./shared";

/**
 * The stage for a puzzle's 3D finish, laid exactly over the board's squares.
 * One unit is one CSS pixel and the camera looks straight down, so at the
 * start the 3D matches the flat board; then the board tilts back, things
 * rise out of it, it turns a little, and it all settles flat again.
 * A curtain in the frame's colour hides the flat board while it's tilted.
 */
export type Stage = {
  scene: Scene;
  /** Everything that tilts and turns with the board. */
  board: Group;
  width: number;
  height: number;
  /** One square's width and height. */
  cellW: number;
  cellH: number;
  /** The middle of a square on the board (z = 0). */
  at(cell: number): Vector3;
  /** Tilt back by `amount` (0 flat … 1 fully tilted, `angle` radians) and turn by `spin`. */
  pose(amount: number, angle: number, spin: number): void;
  /** How much the flat board is hidden (0 … 1). */
  curtain(amount: number): void;
  /** The whole stage's opacity, for fading out at the end. */
  fade(amount: number): void;
  /** Runs `frame` every frame for `duration` seconds (t: seconds since the start). */
  play(duration: number, frame: (t: number, dt: number) => void): void;
  dispose(): void;
};

export function createStage(container: HTMLElement, size: number): Stage {
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const curtain = document.createElement("div");
  curtain.className = "solve-curtain";
  curtain.style.opacity = "0";
  container.append(curtain);

  const renderer: WebGLRenderer = createRenderer(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  container.append(renderer.domElement);

  const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 1, 6000);
  camera.position.z = 3000;
  const scene = new Scene();
  // Light from the upper left, in front: tops face the viewer and stay their
  // true colour; sides fall into shade.
  const key = new DirectionalLight(0xffffff, 1.5);
  key.position.set(-0.55, 0.75, 1).multiplyScalar(1000);
  scene.add(new AmbientLight(0xffffff, 1.9), key);
  const board = new Group();
  scene.add(board);

  const cellW = width / size;
  const cellH = height / size;
  let frameId = 0;

  return {
    scene,
    board,
    width,
    height,
    cellW,
    cellH,
    at(cell) {
      const row = Math.floor(cell / size);
      const col = cell % size;
      return new Vector3(-width / 2 + (col + 0.5) * cellW, height / 2 - (row + 0.5) * cellH, 0);
    },
    pose(amount, angle, spin) {
      board.rotation.set(-amount * angle, 0, spin);
      // Step back a little while tilted, so the turning board stays inside.
      camera.zoom = 1 - 0.18 * amount;
      camera.updateProjectionMatrix();
    },
    curtain(amount) {
      curtain.style.opacity = String(amount);
    },
    fade(amount) {
      container.style.opacity = String(amount);
    },
    play(duration, frame) {
      const start = performance.now();
      let last = start;
      const loop = (now: number) => {
        const t = Math.max(now - start, 0) / 1000;
        frame(t, Math.min(Math.max(now - last, 0) / 1000, 0.05));
        last = now;
        renderer.render(scene, camera);
        frameId = t < duration ? requestAnimationFrame(loop) : 0;
      };
      frame(0, 0);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(loop);
    },
    dispose() {
      cancelAnimationFrame(frameId);
      scene.traverse(disposeObject);
      disposeRenderer(renderer);
      curtain.remove();
    },
  };
}

function disposeObject(object: Object3D) {
  if (!(object instanceof Mesh) && !("geometry" in object)) return;
  const mesh = object as Mesh;
  mesh.geometry?.dispose();
  const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
  for (const material of materials) {
    (material as Material & { map?: { dispose(): void } | null }).map?.dispose();
    material.dispose();
  }
  // Instanced meshes keep their own buffers.
  (mesh as Mesh & { dispose?: () => void }).dispose?.();
}

// ---------- Timing ----------

export const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

/** 0 before `a`, 1 after `b`, eased in between. */
export function smooth(a: number, b: number, t: number) {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
}

/** 0 → 1 with a small overshoot, so things pop up. */
export function backOut(x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c = 1.7;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
}

/** In over [a, b], out over [c, d]. */
export const envelope = (a: number, b: number, c: number, d: number, t: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

// ---------- Colours from the page ----------

let probe: CanvasRenderingContext2D | null | undefined;

/**
 * Any CSS colour (rgb(), color-mix() results, oklab() …) as a three.js Color,
 * by letting a canvas resolve it. Transparent or unreadable colours give `fallback`.
 */
export function cssColor(value: string | null | undefined, fallback: string): Color {
  if (probe === undefined) probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!value || !probe) return new Color(fallback);
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = fallback;
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  if (a < 8) return new Color(fallback);
  return new Color(`rgb(${r}, ${g}, ${b})`);
}

/** A computed style of an element (empty if there's no element). */
export const styleOf = (element: Element | null | undefined, property: string) =>
  element ? getComputedStyle(element).getPropertyValue(property) : "";

/** The frame colour behind boards (for the curtain and empty space). */
export const frameColor = () => cssColor(styleOf(document.documentElement, "--theme-frame"), "#10162a");
