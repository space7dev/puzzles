import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { cssColor, type Stage } from "./stage";

/**
 * Grid puzzles in 3D: every square of the board becomes a tile that can rise,
 * float and flip. The tiles' tops are a picture of the board itself, so at the
 * start the 3D looks exactly like the flat board (numbers, labels and all).
 */

export type Tile = {
  /** The square's index on the board. */
  cell: number;
  element: HTMLElement;
  /** Moves and turns the whole tile; its top is at z = 0 of this group. */
  group: Group;
  /** The square's centre and size on the stage. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The square's background colour. */
  color: Color;
  /** Raises the tile (its top) to `height`, with a body underneath. */
  lift(height: number): void;
};

/** The board's squares, in order (everything in the board but the celebration). */
export const squaresOf = (container: HTMLElement) => {
  const board = container.closest(".celebration-effect")?.parentElement;
  return board
    ? [...board.children].filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && !child.matches(".celebration-effect, .celebration"),
      )
    : [];
};

/**
 * Tiles for each square, with the board's face painted on top. Resolves once
 * the face is ready (icons are drawn from their SVG, which loads as an image).
 */
export async function createTiles(stage: Stage, container: HTMLElement, squares: HTMLElement[]): Promise<Tile[]> {
  const origin = container.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const face = await paintBoard(squares, origin, scale);
  const texture = new CanvasTexture(face);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const top = new MeshBasicMaterial({ map: texture });
  const body = new BoxGeometry(1, 1, 1).translate(0, 0, -0.5);
  // Sides take a little of the puzzle's colour, so tall tiles read as solid shapes.
  const hue = cssColor(getComputedStyle(container).getPropertyValue("--hue"), "#8b9cff");
  const sides = new Map<string, MeshLambertMaterial>();

  return squares.map((element, cell) => {
    const rect = element.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const x = rect.left - origin.left + w / 2 - stage.width / 2;
    const y = stage.height / 2 - (rect.top - origin.top + h / 2);
    const color = squareColor(element);

    // The top: this square's part of the board's picture.
    const plane = new PlaneGeometry(w, h);
    const left = (rect.left - origin.left) / origin.width;
    const right = (rect.right - origin.left) / origin.width;
    const upper = 1 - (rect.top - origin.top) / origin.height;
    const lower = 1 - (rect.bottom - origin.top) / origin.height;
    // PlaneGeometry's corners: top left, top right, bottom left, bottom right.
    plane.setAttribute("uv", new Float32BufferAttribute([left, upper, right, upper, left, lower, right, lower], 2));
    const topMesh = new Mesh(plane, top);
    topMesh.position.z = 0.3;

    // The body: the square's colour, shaded on its sides.
    const key = color.getHexString();
    let side = sides.get(key);
    if (!side) {
      side = new MeshLambertMaterial({ color: color.clone().lerp(hue, 0.3).multiplyScalar(0.85) });
      sides.set(key, side);
    }
    const bodyMesh = new Mesh(body, side);
    bodyMesh.scale.set(w * 0.98, h * 0.98, 0.5);

    const group = new Group();
    group.position.set(x, y, 0);
    group.add(bodyMesh, topMesh);
    stage.board.add(group);
    return {
      cell,
      element,
      group,
      x,
      y,
      w,
      h,
      color,
      lift(height: number) {
        const raised = Math.max(height, 0.5);
        group.position.z = raised;
        bodyMesh.scale.z = raised;
      },
    };
  });
}

/** A square's colour: its background, or the first colour of its gradient. */
function squareColor(element: HTMLElement) {
  const style = getComputedStyle(element);
  const background = style.backgroundColor;
  const first = style.backgroundImage.match(/(rgba?|color|oklab|oklch|hsla?)\([^)]*\)/)?.[0];
  // No colour of its own: its gradient's first colour, else the board's.
  const board = `#${cssColor(getComputedStyle(element.parentElement ?? element).backgroundColor, "#161d31").getHexString()}`;
  return cssColor(isClear(background) ? first : background, board);
}

const isClear = (css: string) => !css || css === "transparent" || /rgba\([^)]*,\s*0\)$/.test(css);

// ---------- Painting the board ----------

/** The board's squares painted onto one canvas, as they look on the page. */
async function paintBoard(squares: HTMLElement[], origin: DOMRect, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(origin.width * scale));
  canvas.height = Math.max(1, Math.round(origin.height * scale));
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  const board = squares[0]?.parentElement;
  if (board) fillBox(context, board, origin, false);
  for (const square of squares) {
    fillBox(context, square, origin, true);
    for (const inner of square.querySelectorAll<HTMLElement>("*")) {
      if (inner.closest("svg")) continue;
      fillBox(context, inner, origin, false);
    }
  }
  // Icons (flags, the clue diagonals …) are SVG: draw each as an image.
  await Promise.all(
    squares.flatMap((square) => [...square.querySelectorAll("svg")].map((svg) => drawSvg(context, svg, origin))),
  );
  for (const square of squares) drawText(context, square, origin);
  return canvas;
}

/** An element's background (colour or gradient) and, for squares, its borders. */
function fillBox(context: CanvasRenderingContext2D, element: Element, origin: DOMRect, borders: boolean) {
  const style = getComputedStyle(element);
  if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) return;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = rect.left - origin.left;
  const y = rect.top - origin.top;
  const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, rect.width / 2, rect.height / 2);
  const colours = style.backgroundImage.match(/(rgba?|color|oklab|oklch|hsla?)\([^)]*\)|#[0-9a-f]{3,8}\b/gi);
  context.save();
  context.globalAlpha = Number(style.opacity) || 1;
  if (!isClear(style.backgroundColor) || colours) {
    context.beginPath();
    context.roundRect(x, y, rect.width, rect.height, radius);
    if (!isClear(style.backgroundColor)) {
      context.fillStyle = style.backgroundColor;
      context.fill();
    }
    if (colours && style.backgroundImage.includes("gradient")) {
      const radial = style.backgroundImage.startsWith("radial");
      const gradient = radial
        ? context.createRadialGradient(x + rect.width / 2, y + rect.height / 2, 0, x + rect.width / 2, y + rect.height / 2, Math.max(rect.width, rect.height) / 2)
        : context.createLinearGradient(x, y, x, y + rect.height);
      colours.forEach((colour, i) => gradient.addColorStop(colours.length > 1 ? i / (colours.length - 1) : 0, colour));
      context.fillStyle = gradient;
      context.fill();
    }
  }
  if (borders)
    for (const [side, bx, by, bw, bh] of [
      ["Top", x, y, rect.width, 0],
      ["Bottom", x, y + rect.height, rect.width, 0],
      ["Left", x, y, 0, rect.height],
      ["Right", x + rect.width, y, 0, rect.height],
    ] as const) {
      const width = parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) || 0;
      if (!width || style.getPropertyValue(`border-${side.toLowerCase()}-style`) === "none") continue;
      context.fillStyle = style.getPropertyValue(`border-${side.toLowerCase()}-color`);
      const inset = side === "Bottom" || side === "Right" ? -width : 0;
      context.fillRect(
        bx + (bw ? 0 : inset),
        by + (bh ? 0 : inset),
        bw || width,
        bh || width,
      );
    }
  context.restore();
}

/** Every piece of text in a square, in its own font, colour and place. */
function drawText(context: CanvasRenderingContext2D, square: HTMLElement, origin: DOMRect) {
  const walker = document.createTreeWalker(square, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim();
    const parent = node.parentElement;
    if (!text || !parent || parent.closest("svg")) continue;
    const style = getComputedStyle(parent);
    if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (!rect.width) continue;
    context.save();
    context.globalAlpha = Number(style.opacity) || 1;
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.fillStyle = style.color;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, rect.left - origin.left + rect.width / 2, rect.top - origin.top + rect.height / 2 + 0.5);
    context.restore();
  }
}

/** An inline SVG icon, with its computed colours written in, drawn where it is. */
function drawSvg(context: CanvasRenderingContext2D, svg: SVGSVGElement, origin: DOMRect) {
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return Promise.resolve();
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(rect.width));
  copy.setAttribute("height", String(rect.height));
  const originals = [svg, ...svg.querySelectorAll("*")];
  const copies = [copy, ...copy.querySelectorAll("*")];
  originals.forEach((original, i) => {
    const style = getComputedStyle(original);
    const target = copies[i] as SVGElement;
    for (const property of ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity", "vector-effect"])
      target.style.setProperty(property, style.getPropertyValue(property).replace("currentcolor", style.color));
    target.setAttribute("color", style.color);
  });
  const markup = new XMLSerializer().serializeToString(copy).replaceAll("currentColor", getComputedStyle(svg).color);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  return image
    .decode()
    .then(() => context.drawImage(image, rect.left - origin.left, rect.top - origin.top, rect.width, rect.height))
    .catch(() => {
      /* An icon that won't draw is left off. */
    });
}
