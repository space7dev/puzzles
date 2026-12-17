import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Points,
  Quaternion,
  Scene,
  Vector3,
} from "three";
import {
  between,
  createRenderer,
  disposeRenderer,
  fillColors,
  glowMaterial,
  palette,
  petalGeometry,
} from "./shared";

/**
 * The Midnight Garden backdrop: fireflies (pollen by day) drifting and
 * glowing, and petals tumbling slowly down through moonlight, behind every
 * page. Moving the pointer turns the view a little, for depth.
 */

export type GardenLook = {
  dark: boolean;
  /** The puzzle's colour on a puzzle page; some fireflies take it. */
  hue?: string;
  /** Quieter on puzzle pages, so the board keeps the attention. */
  calm: boolean;
};

export type GardenScene = {
  setLook(look: GardenLook): void;
  setMotion(moving: boolean): void;
  dispose(): void;
};

const CAMERA_Z = 10;
const FOV = 50;

type Petal = {
  x: number;
  y: number;
  z: number;
  fall: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  axis: Vector3;
  spin: number;
  angle: number;
  size: number;
};

export function createGardenScene(container: HTMLElement, look: GardenLook, moving: boolean): GardenScene {
  const small = window.matchMedia("(max-width: 760px)").matches;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const renderer = createRenderer(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
  container.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.z = CAMERA_Z;

  // Moonlight from the upper left, and a soft sky/ground fill.
  const sky = new HemisphereLight(0xc9d2ff, 0x2a1d4a, 1.4);
  const moon = new DirectionalLight(0xffffff, 1.6);
  moon.position.set(-4, 6, 8);
  scene.add(sky, moon);

  // ---------- Fireflies ----------
  const fireflyCount = small ? 38 : 72;
  const glowGeometry = new BufferGeometry();
  const positions = new Float32Array(fireflyCount * 3);
  const phases = new Float32Array(fireflyCount);
  const sizes = new Float32Array(fireflyCount);
  for (let i = 0; i < fireflyCount; i++) {
    positions.set([between(-1.05, 1.05), between(-1, 1), between(-7, 3)], i * 3);
    phases[i] = Math.random();
    sizes[i] = between(0.55, 1.35);
  }
  const fireflyColors = new Float32Array(fireflyCount * 3);
  glowGeometry.setAttribute("position", new BufferAttribute(positions, 3));
  glowGeometry.setAttribute("aPhase", new BufferAttribute(phases, 1));
  glowGeometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  glowGeometry.setAttribute("aColor", new BufferAttribute(fireflyColors, 3));
  let glow = glowMaterial(look.dark);
  const fireflies = new Points(glowGeometry, glow);
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  // ---------- Petals ----------
  const petalCount = small ? 14 : 26;
  const petalMaterial = new MeshLambertMaterial({ side: DoubleSide, transparent: true, depthWrite: false });
  const petalMesh = new InstancedMesh(petalGeometry(), petalMaterial, petalCount);
  petalMesh.frustumCulled = false;
  scene.add(petalMesh);
  const petals: Petal[] = Array.from({ length: petalCount }, () => ({
    x: between(-1, 1),
    y: between(-1.15, 1.15),
    z: between(-6, 2),
    fall: between(0.022, 0.045),
    sway: between(0.25, 0.7),
    swaySpeed: between(0.25, 0.55),
    phase: between(0, Math.PI * 2),
    axis: new Vector3(between(-1, 1), between(-1, 1), between(-0.4, 0.4)).normalize(),
    spin: between(0.35, 0.95) * (Math.random() < 0.5 ? -1 : 1),
    angle: between(0, Math.PI * 2),
    size: between(0.26, 0.48),
  }));

  // ---------- Look ----------
  function applyLook(next: GardenLook) {
    if (next.dark !== look.dark) {
      // Blending differs between themes, so the material is rebuilt.
      const old = glow;
      glow = glowMaterial(next.dark);
      for (const key of Object.keys(old.uniforms)) glow.uniforms[key].value = old.uniforms[key].value;
      fireflies.material = glow;
      old.dispose();
    }
    look = next;
    const colors = palette(look.dark);
    // On a puzzle page, every third firefly takes the puzzle's colour.
    const glowColors = look.hue ? [...colors.glow.slice(0, 2), look.hue] : colors.glow;
    fillColors(fireflyColors, glowColors, fireflyCount);
    glowGeometry.attributes.aColor.needsUpdate = true;
    const color = new Color();
    for (let i = 0; i < petalCount; i++)
      petalMesh.setColorAt(i, color.set(colors.petals[i % colors.petals.length]));
    if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;
    glow.uniforms.uOpacity.value = (look.dark ? 0.95 : 0.6) * (look.calm ? 0.7 : 1);
    petalMaterial.opacity = (look.dark ? 0.62 : 0.6) * (look.calm ? 0.75 : 1);
    sky.color.set(look.dark ? 0xc9d2ff : 0xffffff);
    sky.groundColor.set(look.dark ? 0x4a3a7a : 0xd9d2ff);
    sky.intensity = look.dark ? 1.6 : 1.9;
    moon.intensity = look.dark ? 1.5 : 1.1;
  }

  // ---------- Size ----------
  let halfWidth = 1;
  let halfHeight = 1;
  function resize() {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    halfHeight = CAMERA_Z * Math.tan(((FOV / 2) * Math.PI) / 180);
    halfWidth = halfHeight * camera.aspect;
    glow.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    glow.uniforms.uSize.value = small ? 240 : 300;
    glow.uniforms.uBounds.value = [halfWidth, halfHeight, 1];
    glow.uniforms.uCameraZ.value = CAMERA_Z;
  }

  // ---------- Frames ----------
  const dummy = new Object3D();
  const spin = new Quaternion();
  const pointer = { x: 0, y: 0 };
  let time = 0;
  let last = performance.now();
  let frame = 0;
  // Phones: 30 frames a second is plenty for drifting light, and kinder to batteries.
  const minFrame = touch ? 1000 / 31 : 0;

  function draw(dt: number) {
    time += dt;
    glow.uniforms.uTime.value = time;
    for (let i = 0; i < petalCount; i++) {
      const petal = petals[i];
      petal.y -= petal.fall * dt;
      if (petal.y < -1.2) {
        petal.y = 1.2;
        petal.x = between(-1, 1);
      }
      petal.angle += petal.spin * dt;
      const depth = (CAMERA_Z - petal.z) / CAMERA_Z;
      dummy.position.set(
        petal.x * halfWidth * depth + Math.sin(time * petal.swaySpeed + petal.phase) * petal.sway,
        petal.y * halfHeight * depth,
        petal.z,
      );
      dummy.quaternion.setFromAxisAngle(petal.axis, petal.angle);
      spin.setFromAxisAngle(Z_AXIS, Math.sin(time * 0.4 + petal.phase) * 0.6);
      dummy.quaternion.multiply(spin);
      dummy.scale.setScalar(petal.size);
      dummy.updateMatrix();
      petalMesh.setMatrixAt(i, dummy.matrix);
    }
    petalMesh.instanceMatrix.needsUpdate = true;
    // Ease the view toward the pointer.
    camera.position.x += (pointer.x * 0.7 - camera.position.x) * Math.min(dt * 1.5, 1);
    camera.position.y += (-pointer.y * 0.45 - camera.position.y) * Math.min(dt * 1.5, 1);
    camera.lookAt(0, 0, -2);
    renderer.render(scene, camera);
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    if (now - last < minFrame) return;
    // After a pause (hidden tab), carry on from where things were.
    draw(Math.min(Math.max(now - last, 0) / 1000, 0.1));
    last = now;
  }

  function start() {
    if (frame || !moving || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  const onPointer = (event: PointerEvent) => {
    pointer.x = event.clientX / window.innerWidth - 0.5;
    pointer.y = event.clientY / window.innerHeight - 0.5;
  };
  const onResize = () => {
    resize();
    if (!frame) draw(0);
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const onLost = (event: Event) => {
    event.preventDefault();
    stop();
  };

  if (!touch) window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  renderer.domElement.addEventListener("webglcontextlost", onLost);

  applyLook(look);
  resize();
  // A still picture first (and only that, when motion is turned down).
  draw(moving ? 0 : 40);
  start();

  return {
    setLook(next) {
      applyLook(next);
      if (!frame) draw(0);
    },
    setMotion(next) {
      moving = next;
      if (moving) start();
      else stop();
    },
    dispose() {
      stop();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      glowGeometry.dispose();
      glow.dispose();
      petalMesh.geometry.dispose();
      petalMaterial.dispose();
      petalMesh.dispose();
      disposeRenderer(renderer);
    },
  };
}

const Z_AXIS = new Vector3(0, 0, 1);
