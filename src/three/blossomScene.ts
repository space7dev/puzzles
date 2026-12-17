import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Points,
  Scene,
  Vector3,
} from "three";
import { between, createRenderer, disposeRenderer, fillColors, glowMaterial, palette, petalGeometry } from "./shared";

/**
 * The "blossom" finish: petals in the board's colours bloom out of the
 * middle of a solved board with a ring of sparks, tumble, then drift down
 * and fade. It plays once (about five seconds) and then stops drawing.
 */

export type BlossomBurst = { dispose(): void };

const CAMERA_Z = 12;
/** When the burst starts, after the board's glow, in seconds. */
const START = 0.45;
const FADE_FROM = 3.4;
const END = 4.7;

type Petal = { position: Vector3; velocity: Vector3; axis: Vector3; spin: number; angle: number; size: number };

export function createBlossomBurst(container: HTMLElement, options: { dark: boolean; hue?: string }): BlossomBurst {
  const small = container.clientWidth < 420;
  const renderer = createRenderer(Math.min(window.devicePixelRatio || 1, 2));
  container.append(renderer.domElement);
  const width = container.clientWidth || 1;
  const height = container.clientHeight || 1;
  renderer.setSize(width, height, false);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, width / height, 0.1, 50);
  camera.position.z = CAMERA_Z;
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 5, 8);
  scene.add(new AmbientLight(0xffffff, options.dark ? 1.1 : 1.5), sun);

  const colors = palette(options.dark);
  const tints = options.hue ? [options.hue, ...colors.petals, options.hue] : colors.petals;

  // ---------- Petals ----------
  const petalCount = small ? 42 : 68;
  const material = new MeshLambertMaterial({ side: DoubleSide, transparent: true });
  const mesh = new InstancedMesh(petalGeometry(), material, petalCount);
  mesh.frustumCulled = false;
  const color = new Color();
  const petals: Petal[] = Array.from({ length: petalCount }, (_, i) => {
    mesh.setColorAt(i, color.set(tints[i % tints.length]));
    const angle = between(0, Math.PI * 2);
    const speed = between(4.5, 9);
    return {
      position: new Vector3(between(-0.2, 0.2), between(-0.2, 0.2), between(-0.2, 0.2)),
      // Outward all round, a little upward, and some toward the viewer.
      velocity: new Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed * 0.85 + 2.2, between(-3, 4)),
      axis: new Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(),
      spin: between(3, 8) * (Math.random() < 0.5 ? -1 : 1),
      angle: between(0, Math.PI * 2),
      size: between(0.38, 0.62),
    };
  });
  scene.add(mesh);

  // ---------- Sparks ----------
  const sparkCount = small ? 30 : 46;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkPhases = new Float32Array(sparkCount);
  const sparkSizes = new Float32Array(sparkCount);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparkDirections = Array.from({ length: sparkCount }, (_, i) => {
    sparkPhases[i] = Math.random();
    sparkSizes[i] = between(0.7, 1.4);
    const angle = (i / sparkCount) * Math.PI * 2 + between(-0.08, 0.08);
    return new Vector3(Math.cos(angle), Math.sin(angle), between(-0.3, 0.3)).multiplyScalar(between(2.6, 4.2));
  });
  fillColors(sparkColors, options.hue ? [options.hue, ...colors.glow] : colors.glow, sparkCount);
  const sparkGeometry = new BufferGeometry();
  sparkGeometry.setAttribute("position", new BufferAttribute(sparkPositions, 3));
  sparkGeometry.setAttribute("aPhase", new BufferAttribute(sparkPhases, 1));
  sparkGeometry.setAttribute("aSize", new BufferAttribute(sparkSizes, 1));
  sparkGeometry.setAttribute("aColor", new BufferAttribute(sparkColors, 3));
  const glow = glowMaterial(options.dark);
  glow.uniforms.uSize.value = small ? 260 : 340;
  glow.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  glow.uniforms.uCameraZ.value = CAMERA_Z;
  glow.uniforms.uOpacity.value = 0;
  const sparks = new Points(sparkGeometry, glow);
  sparks.frustumCulled = false;
  scene.add(sparks);

  // ---------- Frames ----------
  const dummy = new Object3D();
  let time = 0;
  let last = performance.now();
  let frame = 0;

  function draw(dt: number) {
    time += dt;
    const t = time - START;
    const drag = Math.exp(-1.7 * dt);
    for (let i = 0; i < petalCount; i++) {
      const petal = petals[i];
      if (t > 0) {
        petal.velocity.multiplyScalar(drag);
        petal.velocity.y -= 4.2 * dt;
        petal.position.addScaledVector(petal.velocity, dt);
        petal.angle += petal.spin * dt;
        petal.spin *= Math.exp(-0.5 * dt);
      }
      dummy.position.copy(petal.position);
      dummy.quaternion.setFromAxisAngle(petal.axis, petal.angle);
      dummy.scale.setScalar(petal.size * popIn(t / 0.35));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = 1 - clamp01((time - FADE_FROM) / (END - FADE_FROM));

    // Sparks race out to a ring and fade.
    const reach = 1 - Math.exp(-4 * Math.max(t, 0));
    sparkDirections.forEach((direction, i) => sparkPositions.set([direction.x * reach, direction.y * reach, direction.z * reach], i * 3));
    sparkGeometry.attributes.position.needsUpdate = true;
    glow.uniforms.uTime.value = time;
    glow.uniforms.uOpacity.value = t < 0 ? 0 : t < 0.15 ? t / 0.15 : 1 - clamp01((t - 0.6) / 1.4);

    renderer.render(scene, camera);
  }

  function loop(now: number) {
    // A frame's timestamp can be a little earlier than the start; never step backwards.
    draw(Math.min(Math.max(now - last, 0) / 1000, 0.05));
    last = now;
    frame = time < END ? requestAnimationFrame(loop) : 0;
  }
  draw(0);
  frame = requestAnimationFrame(loop);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
      sparkGeometry.dispose();
      glow.dispose();
      disposeRenderer(renderer);
    },
  };
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

/** 0 â†’ 1 with a small overshoot, so petals pop open. */
function popIn(x: number) {
  if (x <= 0) return 0.001;
  if (x >= 1) return 1;
  const c = 1.9;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
}
