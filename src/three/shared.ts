import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  Points,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  WebGLRenderer,
} from "three";

/**
 * Pieces shared by the Midnight Garden backdrop and the blossom finish:
 * a petal shape, glowing points, the colours of both themes and a renderer.
 * Only these modules import three.js, and only lazily, so the app's first
 * screen doesn't wait for it.
 */

/** Colours from theme.css (both themes), so the 3D matches the rest of the design. */
export const PALETTES = {
  dark: {
    glow: ["#f7c76b", "#6ee7b7", "#ffe3a3", "#8b9cff", "#f7c76b"],
    petals: ["#e879b9", "#b6a4ff", "#f8bfd4", "#8b9cff"],
  },
  light: {
    glow: ["#c48a0a", "#0f9f73", "#6d5ef5", "#e0559f", "#1f9fe0"],
    petals: ["#f3a9c4", "#c9bdff", "#ffc6dc", "#9ad9f5"],
  },
} as const;

export const palette = (dark: boolean) => (dark ? PALETTES.dark : PALETTES.light);

/** A slightly cupped petal, about 0.8 Ã— 1 units, so it catches the light as it turns. */
export function petalGeometry() {
  const shape = new Shape();
  shape.moveTo(0, -0.5);
  shape.bezierCurveTo(0.44, -0.24, 0.38, 0.3, 0, 0.5);
  shape.bezierCurveTo(-0.38, 0.3, -0.44, -0.24, 0, -0.5);
  const geometry = new ShapeGeometry(shape, 10);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) + 0.5;
    position.setZ(i, x * x * 0.9 + y * y * 0.12);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Soft glowing points. Each point has a size, a phase (so they don't pulse
 * together) and a colour; `uMotion` is 0 for a still picture.
 * Points drift around their position in the vertex shader, so moving them
 * costs nothing on the CPU. `uBounds` stretches positions given in -1..1 to
 * the visible area, wider for points further away.
 */
export function glowMaterial(dark: boolean) {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMotion: { value: 1 },
      uSize: { value: 190 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: 1 },
      uBounds: { value: [1, 1, 1] },
      uCameraZ: { value: 10 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMotion;
      uniform float uSize;
      uniform float uPixelRatio;
      uniform vec3 uBounds;
      uniform float uCameraZ;
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        vec3 p = position;
        p.xy *= uBounds.xy * (uCameraZ - p.z) / uCameraZ;
        float t = uTime * 0.22 * uMotion + aPhase * 6.2831;
        p.x += sin(t * 0.9 + aPhase * 3.0) * 0.55;
        p.y += sin(t * 0.7) * 0.4 + cos(t * 0.31) * 0.3;
        p.z += cos(t * 0.8 + aPhase) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float pulse = 0.5 + 0.5 * sin(uTime * (0.6 + aPhase * 0.9) + aPhase * 20.0);
        vGlow = 0.3 + 0.7 * pulse * pulse * pulse;
        gl_PointSize = uSize * aSize * uPixelRatio / -mv.z * (0.65 + 0.35 * vGlow);
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float halo = pow(max(1.0 - d, 0.0), 1.7);
        float core = smoothstep(0.32, 0.0, d);
        float alpha = (halo * 0.75 + core * 0.7) * vGlow * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.55), alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    // Light adds up on the dark theme; on the light page it would vanish, so plain blending there.
    blending: dark ? AdditiveBlending : NormalBlending,
  });
}

/** Writes colours (in linear space, as three.js expects) into a flat array. */
export function fillColors(target: Float32Array, colors: readonly string[], count: number) {
  const color = new Color();
  for (let i = 0; i < count; i++) {
    color.set(colors[i % colors.length]);
    target.set([color.r, color.g, color.b], i * 3);
  }
}

/** A see-through renderer that throws if WebGL isn't available. */
export function createRenderer(pixelRatio: number) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

/** Ending a scene: free its GPU memory and its WebGL context (browsers allow only a few). */
export function disposeRenderer(renderer: WebGLRenderer) {
  renderer.dispose();
  renderer.forceContextLoss();
  renderer.domElement.remove();
}

/** A random number in a range. */
export const between = (low: number, high: number) => low + Math.random() * (high - low);

/**
 * Glowing points for the 3D finishes (lanterns, lamps, seeds …), sized in
 * pixels for the finish stage's camera (3000 units away).
 */
export function glowPoints(count: number, colors: readonly string[], size: number, dark: boolean) {
  const positions = new Float32Array(count * 3);
  const colorValues = new Float32Array(count * 3);
  fillColors(colorValues, colors, count);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aPhase", new BufferAttribute(new Float32Array(count).map(() => Math.random()), 1));
  geometry.setAttribute("aSize", new BufferAttribute(new Float32Array(count).map(() => between(0.75, 1.2)), 1));
  geometry.setAttribute("aColor", new BufferAttribute(colorValues, 3));
  const material = glowMaterial(dark);
  material.uniforms.uCameraZ.value = 1e7;
  material.uniforms.uSize.value = 3000 * size;
  material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    set(i: number, x: number, y: number, z: number) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    },
    /** After moving points: the time (for twinkling) and how strongly they glow. */
    commit(time: number, opacity: number) {
      geometry.attributes.position.needsUpdate = true;
      material.uniforms.uTime.value = time;
      material.uniforms.uOpacity.value = opacity;
    },
  };
}