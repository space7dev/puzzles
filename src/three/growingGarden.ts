import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { createRenderer, disposeRenderer, glowPoints, palette, petalGeometry } from "./shared";
import { backOut, clamp01 } from "./stage";

/**
 * Your garden in 3D: a raised bed with a plot for each day of the last few
 * weeks, a flower in each plot for every daily puzzle solved that day (in the
 * puzzle's colour, shaped by its kind), a tree behind that grows with every
 * daily ever solved, and a firefly for each day of the current streak.
 * New flowers grow up out of the soil; the rest sway in a soft breeze.
 */

export type FlowerShape = "daisy" | "tulip" | "bell" | "star";

export type GardenFlower = {
  key: string;
  hue: string;
  shape: FlowerShape;
  /** Its spot in the plot, -0.5..0.5 each way. */
  spot: [number, number];
  /** 0..1: a little height variety between puzzles. */
  height: number;
};

export type GardenPlot = {
  row: number;
  column: number;
  today: boolean;
  future: boolean;
  flowers: GardenFlower[];
};

export type GardenData = {
  weeks: number;
  plots: GardenPlot[];
  /** Keys of flowers to grow in (the rest are already grown). */
  fresh: ReadonlySet<string>;
  /** The tree behind the bed (none on the small home-screen preview). */
  tree: { growth: number; blossoms: number } | null;
  fireflies: number;
};

export type GardenOptions = { dark: boolean; moving: boolean; compact: boolean };

export type GrowingGarden = {
  /** The plot under a point on the screen, by its index in `plots`. */
  plotAt(clientX: number, clientY: number): number | null;
  /** Outlines a plot (or none). */
  highlight(index: number | null): void;
  setMotion(moving: boolean): void;
  dispose(): void;
};

const PITCH = 1;
const PLOT = 0.84;
const BASE_TOP = 0.18;
const SOIL_TOP = 0.24;
const RIM = 0.16;

const SHAPES: Record<FlowerShape, { count: number; tilt: number; length: number; width: number }> = {
  daisy: { count: 8, tilt: 0.32, length: 0.11, width: 0.06 },
  tulip: { count: 5, tilt: 1.15, length: 0.12, width: 0.085 },
  bell: { count: 5, tilt: -0.55, length: 0.1, width: 0.08 },
  star: { count: 5, tilt: 0.6, length: 0.115, width: 0.055 },
};

const COLORS = {
  dark: {
    wood: "#3b3050",
    rim: "#4c3e66",
    soil: "#241c31",
    soilFuture: "#1b1729",
    stem: "#3f9a72",
    centre: "#ffd27a",
    trunk: "#5d4870",
    crown: ["#2f7564", "#357f6b", "#2a6658"],
    today: "#f7c76b",
    hover: "#ffffff",
    sky: "#9aa6ff",
    ground: "#1b1030",
    sun: "#cfd8ff",
    glow: 0.42,
  },
  light: {
    wood: "#b98d63",
    rim: "#a57a52",
    soil: "#6e5442",
    soilFuture: "#b7a18a",
    stem: "#4c9a48",
    centre: "#e2a227",
    trunk: "#7c5538",
    crown: ["#62b25c", "#6fbd63", "#559f50"],
    today: "#c48a0a",
    hover: "#1d2333",
    sky: "#ffffff",
    ground: "#c2b294",
    sun: "#fff3d6",
    glow: 0.06,
  },
} as const;

/** Lambert that also glows in its own (instance) colour, so flowers shine at night. */
function glowingLambert(glow: number) {
  const material = new MeshLambertMaterial({ side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
       #ifdef USE_COLOR
         totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(3)};
       #endif`,
    );
  };
  material.customProgramCacheKey = () => `garden-glow-${glow}`;
  return material;
}

/** A small seeded random generator, so the tree looks the same every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Bloom = {
  flower: GardenFlower;
  base: Vector3;
  height: number;
  phase: number;
  /** Seconds after the start when it begins to grow, or -1 if already grown. */
  grow: number;
  petalStart: number;
};

export function createGrowingGarden(
  container: HTMLElement,
  data: GardenData,
  options: GardenOptions,
): GrowingGarden {
  const { dark, compact } = options;
  let moving = options.moving;
  const colors = dark ? COLORS.dark : COLORS.light;
  const renderer = createRenderer(Math.min(window.devicePixelRatio || 1, 2));
  container.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(compact ? 30 : 34, 1, 0.1, 100);
  scene.add(new HemisphereLight(colors.sky, colors.ground, dark ? 1.25 : 1.7));
  const sun = new DirectionalLight(colors.sun, dark ? 1.5 : 1.9);
  sun.position.set(-4, 8, 5);
  scene.add(sun);

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(item: T) => (disposables.push(item), item);

  const columns = 7;
  const rows = data.weeks;
  const width = columns * PITCH;
  const depth = rows * PITCH;
  const plotCentre = (row: number, column: number) =>
    new Vector3((column - (columns - 1) / 2) * PITCH, 0, (row - (rows - 1) / 2) * PITCH);

  // ---------- The bed ----------
  const garden = new Group();
  scene.add(garden);
  const wood = keep(new MeshLambertMaterial({ color: colors.wood }));
  const rimMaterial = keep(new MeshLambertMaterial({ color: colors.rim }));
  const baseGeometry = keep(new BoxGeometry(width + 0.2, BASE_TOP, depth + 0.2));
  const base = new Mesh(baseGeometry, wood);
  base.position.y = BASE_TOP / 2;
  garden.add(base);
  const rimHeight = SOIL_TOP + 0.1;
  for (const [w, d, x, z] of [
    [width + 0.2 + RIM * 2, RIM, 0, -(depth / 2 + 0.1 + RIM / 2)],
    [width + 0.2 + RIM * 2, RIM, 0, depth / 2 + 0.1 + RIM / 2],
    [RIM, depth + 0.2, -(width / 2 + 0.1 + RIM / 2), 0],
    [RIM, depth + 0.2, width / 2 + 0.1 + RIM / 2, 0],
  ]) {
    const rim = new Mesh(keep(new BoxGeometry(w, rimHeight, d)), rimMaterial);
    rim.position.set(x, rimHeight / 2, z);
    garden.add(rim);
  }

  const dummy = new Object3D();
  const soilGeometry = keep(new BoxGeometry(PLOT, SOIL_TOP - BASE_TOP + 0.02, PLOT));
  const soilMaterial = keep(new MeshLambertMaterial());
  const soil = keep(new InstancedMesh(soilGeometry, soilMaterial, data.plots.length));
  const soilColor = new Color(colors.soil);
  const futureColor = new Color(colors.soilFuture);
  data.plots.forEach((plot, i) => {
    const centre = plotCentre(plot.row, plot.column);
    dummy.position.set(centre.x, (SOIL_TOP + BASE_TOP) / 2 - 0.01, centre.z);
    dummy.updateMatrix();
    soil.setMatrixAt(i, dummy.matrix);
    soil.setColorAt(i, plot.future ? futureColor : soilColor);
  });
  garden.add(soil);

  /** A thin square outline around a plot (today's, and the one pointed at). */
  function outline(color: string, opacity: number) {
    const material = keep(new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    const group = new Group();
    const t = 0.05;
    const s = PLOT + 0.06;
    for (const [w, d, x, z] of [
      [s, t, 0, -s / 2],
      [s, t, 0, s / 2],
      [t, s, -s / 2, 0],
      [t, s, s / 2, 0],
    ]) {
      const bar = new Mesh(keep(new BoxGeometry(w, 0.02, d)), material);
      bar.position.set(x, SOIL_TOP + 0.012, z);
      group.add(bar);
    }
    group.visible = false;
    garden.add(group);
    return { group, material };
  }
  const todayIndex = data.plots.findIndex((plot) => plot.today);
  const todayMark = outline(colors.today, 0.9);
  if (todayIndex >= 0) {
    const centre = plotCentre(data.plots[todayIndex].row, data.plots[todayIndex].column);
    todayMark.group.position.set(centre.x, 0, centre.z);
    todayMark.group.visible = true;
  }
  const hoverMark = outline(colors.hover, dark ? 0.55 : 0.45);

  // ---------- Flowers ----------
  const blooms: Bloom[] = [];
  // Bigger on the small preview, so they still read as flowers.
  const bloomSize = compact ? 1.35 : 1;
  let petalCount = 0;
  // New flowers grow in order: oldest day first, then puzzle by puzzle, all
  // within a few seconds however many there are.
  const freshCount = data.plots.reduce(
    (sum, plot) => sum + plot.flowers.filter((flower) => data.fresh.has(flower.key)).length,
    0,
  );
  const stagger = Math.min(0.12, 3 / Math.max(freshCount, 1));
  let growOrder = 0;
  for (const plot of data.plots) {
    const centre = plotCentre(plot.row, plot.column);
    for (const flower of plot.flowers) {
      const fresh = data.fresh.has(flower.key);
      blooms.push({
        flower,
        base: new Vector3(centre.x + flower.spot[0] * PLOT * 0.92, SOIL_TOP, centre.z + flower.spot[1] * PLOT * 0.92),
        height: (0.24 + flower.height * 0.2) * bloomSize,
        phase: Math.random() * Math.PI * 2,
        grow: fresh && moving ? 0.6 + growOrder++ * stagger : -1,
        petalStart: petalCount,
      });
      petalCount += SHAPES[flower.shape].count;
    }
  }

  const unitPetal = keep(petalGeometry().translate(0, 0.5, 0));
  const petalMaterial = keep(glowingLambert(colors.glow));
  const petals = keep(new InstancedMesh(unitPetal, petalMaterial, Math.max(petalCount, 1)));
  petals.count = petalCount;
  const stemGeometry = keep(new CylinderGeometry(0.009, 0.013, 1, 5, 1).translate(0, 0.5, 0));
  const stems = keep(new InstancedMesh(stemGeometry, keep(new MeshLambertMaterial({ color: colors.stem })), Math.max(blooms.length, 1)));
  stems.count = blooms.length;
  const leaves = keep(
    new InstancedMesh(unitPetal, keep(new MeshLambertMaterial({ color: colors.stem, side: DoubleSide })), Math.max(blooms.length, 1)),
  );
  leaves.count = blooms.length;
  const centreGeometry = keep(new SphereGeometry(0.03, 8, 6));
  const centres = keep(new InstancedMesh(centreGeometry, keep(glowingLambert(colors.glow * 0.6)), Math.max(blooms.length, 1)));
  centres.count = blooms.length;
  const centreColor = new Color(colors.centre);
  const petalColor = new Color();
  for (const [i, bloom] of blooms.entries()) {
    petalColor.set(bloom.flower.hue);
    for (let p = 0; p < SHAPES[bloom.flower.shape].count; p++) petals.setColorAt(bloom.petalStart + p, petalColor);
    centres.setColorAt(i, bloom.flower.shape === "tulip" ? petalColor : centreColor);
  }
  for (const mesh of [petals, stems, leaves, centres]) {
    mesh.frustumCulled = false;
    garden.add(mesh);
  }

  // ---------- The tree ----------
  type Sway = { mesh: Object3D; base: Vector3; phase: number };
  const treeSway: Sway[] = [];
  let treeHeight = 0;
  let treeR = 0;
  let treeGroup: Group | null = null;
  if (data.tree) {
    const { growth, blossoms } = data.tree;
    const random = seeded(7);
    treeR = 0.3 + growth * 0.85;
    const tree = (treeGroup = new Group());
    garden.add(tree);
    // A little mound of soil it grows from.
    const mound = new Mesh(keep(new SphereGeometry(0.55, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), keep(new MeshLambertMaterial({ color: colors.soil })));
    mound.scale.y = 0.35;
    tree.add(mound);
    if (growth === 0) {
      const seed = new Mesh(keep(new SphereGeometry(0.06, 10, 8)), keep(new MeshLambertMaterial({ color: colors.trunk })));
      seed.position.y = 0.2;
      seed.scale.set(1, 0.7, 1);
      tree.add(seed);
      treeHeight = 0.4;
    } else {
      const height = 0.4 + growth * 2.1;
      const trunkRadius = 0.03 + growth * 0.1;
      const trunk = new Mesh(
        keep(new CylinderGeometry(trunkRadius * 0.6, trunkRadius, height, 9, 1).translate(0, height / 2, 0)),
        keep(new MeshLambertMaterial({ color: colors.trunk })),
      );
      tree.add(trunk);
      const crownMaterials = colors.crown.map((color) => keep(new MeshLambertMaterial({ color, flatShading: true })));
      const clusters = 1 + Math.round(growth * 5);
      const crownRadius = 0.14 + growth * 0.68;
      const crown: { position: Vector3; radius: number }[] = [];
      for (let i = 0; i < clusters; i++) {
        const angle = (i / clusters) * Math.PI * 2 + random();
        const out = i === 0 ? 0 : crownRadius * (0.55 + random() * 0.3);
        const position = new Vector3(
          Math.cos(angle) * out,
          height + (i === 0 ? 0.1 : (random() - 0.4) * crownRadius * 0.8),
          Math.sin(angle) * out * 0.7,
        );
        const radius = crownRadius * (i === 0 ? 1 : 0.62 + random() * 0.25);
        const ball = new Mesh(keep(new IcosahedronGeometry(radius, 1)), crownMaterials[i % crownMaterials.length]);
        ball.position.copy(position);
        ball.rotation.set(random() * 3, random() * 3, 0);
        tree.add(ball);
        treeSway.push({ mesh: ball, base: position.clone(), phase: random() * 6 });
        crown.push({ position, radius });
      }
      treeHeight = height + crownRadius * 1.3;
      // Blossoms dot the crown once it's big enough.
      const shown = growth > 0.18 ? blossoms : 0;
      if (shown) {
        const blossomMesh = keep(
          new InstancedMesh(keep(new SphereGeometry(0.05 + growth * 0.03, 8, 6)), keep(glowingLambert(colors.glow)), shown),
        );
        const tones = palette(dark).petals;
        const tone = new Color();
        for (let i = 0; i < shown; i++) {
          const { position, radius: r } = crown[i % crown.length];
          // On the upper part of the ball, where they can be seen.
          const u = random() * Math.PI * 2;
          const v = Math.acos(random() * 1.6 - 0.6);
          dummy.position.set(
            position.x + Math.sin(v) * Math.cos(u) * r,
            position.y + Math.cos(v) * r,
            position.z + Math.sin(v) * Math.sin(u) * r,
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          blossomMesh.setMatrixAt(i, dummy.matrix);
          blossomMesh.setColorAt(i, tone.set(tones[i % tones.length]));
        }
        tree.add(blossomMesh);
      }
    }
  }

  // ---------- Fireflies: one per day of the streak ----------
  const fireflyCount = Math.min(data.fireflies, 30);
  const fireflies = fireflyCount ? glowPoints(fireflyCount, palette(dark).glow, compact ? 0.075 : 0.085, dark) : null;
  if (fireflies) {
    const random = seeded(3);
    for (let i = 0; i < fireflyCount; i++)
      fireflies.set(i, (random() - 0.5) * width * 0.9, 0.7 + random() * (compact ? 0.6 : 1.4), (random() - 0.5) * depth * 0.9);
    keep(fireflies.points.geometry);
    keep(fireflies.points.material as ShaderMaterial);
    garden.add(fireflies.points);
  }

  // ---------- Camera: the whole garden in view ----------
  let elevation = compact ? 0.5 : 0.78;
  const hw = width / 2 + 0.3;
  const hd = depth / 2 + 0.3;
  let bounds: Vector3[] = [];
  const target = new Vector3();
  /**
   * Fits the garden to the screen's shape. Wide: the tree stands beside the
   * bed, so the bed gets the height. Tall (phones): the bed turns a quarter,
   * weeks running left to right and days front to back, with the tree
   * behind. In between: the tree behind the bed. Then the points that must
   * stay in view, and the middle of them to look at (a little low, for the bed).
   */
  function arrange(aspect: number) {
    const wide = aspect > 1.3;
    const tall = !compact && aspect < 0.85;
    garden.rotation.y = tall ? Math.PI / 2 : 0;
    garden.updateMatrixWorld();
    elevation = compact ? 0.5 : tall ? 0.9 : 0.78;
    bounds = [];
    for (const x of [-hw, hw]) for (const z of [-hd, hd]) for (const y of [0, SOIL_TOP + 0.5]) bounds.push(new Vector3(x, y, z));
    if (treeGroup) {
      // (Turned, the bed's +x points away from the camera and its +z to the right.)
      const x = wide ? hw + treeR * 0.95 : tall ? hw + treeR * 0.8 : width / 2 - 1.1;
      const z = wide ? -depth / 2 + 0.5 : tall ? depth / 2 - 0.6 : -(depth / 2 + 0.75);
      treeGroup.position.set(x, 0, z);
      for (const dx of [-treeR, treeR])
        bounds.push(new Vector3(x + dx, treeHeight, z), new Vector3(x + dx, 0, z - treeR), new Vector3(x + dx, 0, z + treeR));
    }
    if (fireflies && !compact) bounds.push(new Vector3(0, 2.2, 0));
    for (const point of bounds) garden.localToWorld(point);
    const xs = bounds.map((p) => p.x);
    const ys = bounds.map((p) => p.y);
    const zs = bounds.map((p) => p.z);
    target.set(
      (Math.min(...xs) + Math.max(...xs)) / 2,
      (Math.min(...ys) + Math.max(...ys)) * 0.35,
      (Math.min(...zs) + Math.max(...zs)) / 2,
    );
  }
  let distance = 10;
  let azimuth = 0;
  const view = new Vector3();
  function place(az: number, d: number) {
    view.set(Math.sin(az) * Math.cos(elevation), Math.sin(elevation), Math.cos(az) * Math.cos(elevation));
    camera.position.copy(target).addScaledVector(view, d);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  const probe = new Vector3();
  function fits(d: number) {
    place(0, d);
    for (const p of bounds) {
      probe.copy(p).project(camera);
      if (Math.abs(probe.x) > 0.94 || Math.abs(probe.y) > 0.92 || probe.z > 1) return false;
    }
    return true;
  }
  function resize() {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    arrange(camera.aspect);
    let low = 2;
    let high = 60;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) high = mid;
      else low = mid;
    }
    distance = high;
    place(azimuth, distance);
  }

  // ---------- Drawing ----------
  const sway = new Quaternion();
  const petalTurn = new Quaternion();
  const euler = new Euler(0, 0, 0, "YXZ");
  const up = new Vector3();
  const matrix = new Matrix4();
  const scale = new Vector3();
  let startTime = performance.now();

  function drawFlowers(time: number) {
    for (const [i, bloom] of blooms.entries()) {
      // New flowers grow up out of the soil, with a little bounce.
      const g = bloom.grow >= 0 ? backOut(clamp01((time - bloom.grow) / 0.75)) : 1;
      const breeze = moving ? Math.sin(time * 1.4 + bloom.phase) * 0.07 + Math.sin(time * 0.6 + bloom.phase * 2) * 0.03 : 0;
      euler.set(breeze * 0.5, 0, breeze, "YXZ");
      sway.setFromEuler(euler);
      const h = bloom.height * Math.max(g, 0.001);
      // Stem
      scale.set(1, h, 1);
      matrix.compose(bloom.base, sway, scale);
      stems.setMatrixAt(i, matrix);
      // Leaf, part-way up, pointing out to one side.
      euler.set(-0.9, bloom.phase, 0, "YXZ");
      petalTurn.setFromEuler(euler);
      up.set(0, h * 0.35, 0).applyQuaternion(sway).add(bloom.base);
      scale.set(0.05 * g * bloomSize, 0.1 * g * bloomSize, 0.05 * g * bloomSize);
      matrix.compose(up, petalTurn, scale);
      leaves.setMatrixAt(i, matrix);
      // Flower head
      const head = up.set(0, h, 0).applyQuaternion(sway).add(bloom.base);
      scale.setScalar(Math.max(g, 0.001) * bloomSize);
      matrix.compose(head, sway, scale);
      centres.setMatrixAt(i, matrix);
      const shape = SHAPES[bloom.flower.shape];
      for (let p = 0; p < shape.count; p++) {
        euler.set(-(Math.PI / 2 - shape.tilt), (p / shape.count) * Math.PI * 2 + bloom.phase, 0, "YXZ");
        petalTurn.setFromEuler(euler).premultiply(sway);
        const s = g * bloomSize;
        scale.set((shape.width / 0.8) * s, shape.length * s, shape.width * s);
        matrix.compose(head, petalTurn, scale);
        petals.setMatrixAt(bloom.petalStart + p, matrix);
      }
    }
    for (const mesh of [petals, stems, leaves, centres]) mesh.instanceMatrix.needsUpdate = true;
  }

  const pointer = new Vector2();
  let frame = 0;
  let last = 0;
  let visible = true;
  function draw() {
    const time = (performance.now() - startTime) / 1000;
    drawFlowers(time);
    for (const leaf of treeSway) {
      leaf.mesh.position.set(
        leaf.base.x + (moving ? Math.sin(time * 0.7 + leaf.phase) * 0.03 : 0),
        leaf.base.y,
        leaf.base.z + (moving ? Math.cos(time * 0.5 + leaf.phase) * 0.02 : 0),
      );
    }
    todayMark.material.opacity = moving ? 0.65 + 0.3 * Math.sin(time * 2) : 0.9;
    fireflies?.commit(time, 1);
    if (moving) {
      const goal = pointer.x * 0.12 + Math.sin(time * 0.15) * 0.04;
      azimuth += (goal - azimuth) * 0.05;
      place(azimuth, distance);
    }
    renderer.render(scene, camera);
  }
  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    if (now - last < 1000 / 40) return;
    last = now;
    draw();
  }
  function start() {
    if (frame || !moving || document.hidden || !visible) return;
    frame = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  /** A fresh picture when nothing is moving (motion turned down, or hidden). */
  const redraw = () => !frame && draw();

  const onPointer = (event: PointerEvent) => {
    const box = container.getBoundingClientRect();
    pointer.x = clamp01((event.clientX - box.left) / Math.max(box.width, 1)) - 0.5;
  };
  const onResize = () => {
    resize();
    redraw();
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const onLost = (event: Event) => {
    event.preventDefault();
    stop();
  };
  const sizeWatch = new ResizeObserver(onResize);
  sizeWatch.observe(container);
  // Off screen (the preview on a scrolled page): no drawing.
  const viewWatch = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
    else stop();
  });
  viewWatch.observe(container);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  renderer.domElement.addEventListener("webglcontextlost", onLost);

  resize();
  startTime = performance.now();
  draw();
  start();

  const raycaster = new Raycaster();
  const ground = new Plane(new Vector3(0, 1, 0), -SOIL_TOP);
  const hit = new Vector3();
  const ndc = new Vector2();

  return {
    plotAt(clientX, clientY) {
      const box = renderer.domElement.getBoundingClientRect();
      ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(ground, hit)) return null;
      garden.worldToLocal(hit); // the bed may be turned
      const column = Math.round(hit.x / PITCH + (columns - 1) / 2);
      const row = Math.round(hit.z / PITCH + (rows - 1) / 2);
      if (column < 0 || column >= columns || row < 0 || row >= rows) return null;
      const centre = plotCentre(row, column);
      if (Math.abs(hit.x - centre.x) > PLOT / 2 + 0.06 || Math.abs(hit.z - centre.z) > PLOT / 2 + 0.06) return null;
      const index = data.plots.findIndex((plot) => plot.row === row && plot.column === column);
      return index < 0 ? null : index;
    },
    highlight(index) {
      const plot = index === null ? undefined : data.plots[index];
      hoverMark.group.visible = !!plot;
      if (plot) {
        const centre = plotCentre(plot.row, plot.column);
        hoverMark.group.position.set(centre.x, 0, centre.z);
      }
      redraw();
    },
    setMotion(next) {
      moving = next;
      if (!moving) {
        // Finish any growing at once, then hold still.
        for (const bloom of blooms) bloom.grow = -1;
        stop();
        azimuth = 0;
        place(azimuth, distance);
        redraw();
      } else start();
    },
    dispose() {
      stop();
      sizeWatch.disconnect();
      viewWatch.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      for (const item of disposables) item.dispose();
      disposeRenderer(renderer);
    },
  };
}

