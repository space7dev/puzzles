import {
  AdditiveBlending,
  CanvasTexture,
  ShaderMaterial,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { SolveFinish } from "../types/finish";
import { backOut, clamp01, createStage, cssColor, envelope, smooth, styleOf } from "./stage";

/**
 * Jigsaw: the finished picture comes apart into real pieces (cut from the
 * puzzle's own outlines), which lift, drift apart and tip a little, then
 * drop back together with a snap, and a gloss sweeps over the picture.
 */
export const DURATION = 6.9;

const DEPTH = 0.12;

export function playFinish(container: HTMLElement, finish: Extract<SolveFinish, { kind: "jigsaw" }>) {
  const { size: n, src, paths } = finish;
  const stage = createStage(container, n);
  let stopped = false;
  const image = new Image();
  image.src = src;
  void image.decode().then(() => {
    if (stopped) return;
    const frame = container.closest(".celebration-effect")?.parentElement;
    const boardRect = frame?.querySelector(".jigsaw-board")?.getBoundingClientRect();
    if (!boardRect) return;
    const origin = container.getBoundingClientRect();
    const unit = boardRect.width / n;
    const left = boardRect.left - origin.left - stage.width / 2;
    const top = stage.height / 2 - (boardRect.top - origin.top);

    // The picture as the board shows it: centred and cropped to a square.
    const picture = document.createElement("canvas");
    picture.width = picture.height = 1024;
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    picture
      .getContext("2d")!
      .drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 1024, 1024);
    const texture = new CanvasTexture(picture);
    texture.colorSpace = SRGBColorSpace;
    const face = new MeshBasicMaterial({ map: texture });
    const edge = new MeshLambertMaterial({ color: cssColor(styleOf(container, "--hue"), "#fb923c").multiplyScalar(0.75) });

    const loader = new SVGLoader();
    const pieces = paths.map((d, i) => {
      const row = Math.floor(i / n);
      const col = i % n;
      const shapes = loader
        .parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`)
        .paths.flatMap((path) => path.toShapes());
      const geometry = new ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: false, curveSegments: 10 });
      // The picture's part under this piece (outline units: its square is 0 to 1).
      const position = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      for (let k = 0; k < position.count; k++) uv.setXY(k, (col + position.getX(k)) / n, 1 - (row + position.getY(k)) / n);
      // Flip y (SVG runs down) and z (so the face that was at z = 0 is on top), in pixels.
      geometry.scale(unit, -unit, -unit);
      geometry.computeVertexNormals();
      const mesh = new Mesh(geometry, [face, edge]);
      // Turn about the piece's middle.
      mesh.position.set(-unit / 2, unit / 2, 0);
      const holder = new Group();
      holder.add(mesh);
      holder.position.set(left + (col + 0.5) * unit, top - (row + 0.5) * unit, 0.5);
      stage.board.add(holder);
      return {
        holder,
        home: holder.position.clone(),
        away: [(col + 0.5 - n / 2) / n, (n / 2 - row - 0.5) / n],
        tip: [Math.random() - 0.5, Math.random() - 0.5],
        wave: Math.hypot(col + 0.5 - n / 2, row + 0.5 - n / 2) / n,
      };
    });

    // A gloss: a soft bright band sweeping across the finished picture (and only the picture).
    const glossMaterial = new ShaderMaterial({
      uniforms: { uProgress: { value: -1 }, uOpacity: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float across = (vUv.x + (1.0 - vUv.y) * 0.5) / 1.5;
          float band = smoothstep(0.11, 0.0, abs(across - uProgress));
          gl_FragColor = vec4(vec3(1.0), band * 0.75 * uOpacity);
        }
      `,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const gloss = new Mesh(new PlaneGeometry(boardRect.width, boardRect.height), glossMaterial);
    stage.board.add(gloss);    const middle = [left + boardRect.width / 2, top - boardRect.height / 2];

    stage.play(DURATION, (t) => {
      stage.pose(smooth(0.35, 1.3, t) - smooth(5.1, 6.1, t), 0.7, 0.3 * Math.sin((t - 1.3) * 0.9) * envelope(1.3, 2.2, 4.4, 5.3, t));
      stage.curtain(smooth(0.2, 0.8, t) - smooth(5.9, 6.4, t));
      stage.fade(1 - smooth(6.3, 6.85, t));
      for (const piece of pieces) {
        const apart = backOut(clamp01((t - 0.4 - piece.wave * 0.6) / 0.8));
        // Then all at once: drop back together, with a little bounce.
        const snap = smooth(3.4, 3.75, t);
        const bounce = Math.sin(clamp01((t - 3.75) / 0.35) * Math.PI) * 0.12 * (t > 3.75 ? 1 : 0);
        const out = apart * (1 - snap);
        const hover = 1 + 0.12 * Math.sin(t * 2.2 + piece.wave * 12) * envelope(1.2, 1.8, 3.0, 3.4, t);
        piece.holder.position.set(
          piece.home.x + piece.away[0] * unit * 1.2 * out,
          piece.home.y + piece.away[1] * unit * 1.2 * out,
          0.5 + unit * (0.9 * out * hover + bounce),
        );
        piece.holder.rotation.set(piece.tip[1] * 0.5 * out, piece.tip[0] * 0.5 * out, 0);
      }
      // The gloss crosses once the picture is whole again.
      gloss.position.set(middle[0], middle[1], 3);
      glossMaterial.uniforms.uProgress.value = -0.15 + 1.3 * smooth(4.0, 4.9, t);
      glossMaterial.uniforms.uOpacity.value = envelope(4.0, 4.15, 4.75, 4.9, t);
    });
  });
  return () => {
    stopped = true;
    stage.dispose();
  };
}
