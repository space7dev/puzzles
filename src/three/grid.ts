import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  type Material,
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
  const board = squares[0]?.parentElement;
  const face = await paintBoard(board ?? null, origin, Math.min(window.devicePixelRatio || 1, 2));
  const texture = new CanvasTexture(face);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const top = new MeshBasicMaterial({ map: texture });
  // Sides take a little of the puzzle's colour, so tall tiles read as solid shapes.
  const hue = cssColor(getComputedStyle(container).getPropertyValue("--hue"), "#8b9cff");
  const sides = new Map<string, MeshLambertMaterial>();

  return squares.map((element, cell) => {
    const color = squareColor(element);
    const key = color.getHexString();
    let side = sides.get(key);
    if (!side) {
      side = new MeshLambertMaterial({ color: color.clone().lerp(hue, 0.3).multiplyScalar(0.85) });
      sides.set(key, side);
    }
    return { ...makeTile(stage, origin, element.getBoundingClientRect(), top, side), cell, element, color };
  });
}

/** A tile without its square: where it is, and how to raise it. */
export type TileBody = Pick<Tile, "group" | "x" | "y" | "w" | "h" | "lift">;

const BODY = new BoxGeometry(1, 1, 1).translate(0, 0, -0.5);

/**
 * One tile over `rect` (a box on the page). Its top shows the same part of
 * `top`'s picture, which covers `origin` (or `uv` gives the part directly:
 * left, right, top and bottom, from 0 to 1).
 */
export function makeTile(
  stage: Stage,
  origin: DOMRect,
  rect: { left: number; top: number; width: number; height: number },
  top: Material,
  side: Material,
  uv?: [number, number, number, number],
): TileBody {
  const w = rect.width;
  const h = rect.height;
  const x = rect.left - origin.left + w / 2 - stage.width / 2;
  const y = stage.height / 2 - (rect.top - origin.top + h / 2);
  const [left, right, upper, lower] = uv ?? [
    (rect.left - origin.left) / origin.width,
    (rect.left + w - origin.left) / origin.width,
    1 - (rect.top - origin.top) / origin.height,
    1 - (rect.top + h - origin.top) / origin.height,
  ];
  const plane = new PlaneGeometry(w, h);
  // PlaneGeometry's corners: top left, top right, bottom left, bottom right.
  plane.setAttribute("uv", new Float32BufferAttribute([left, upper, right, upper, left, lower, right, lower], 2));
  const topMesh = new Mesh(plane, top);
  topMesh.position.z = 0.3;
  const bodyMesh = new Mesh(BODY, side);
  bodyMesh.scale.set(w * 0.98, h * 0.98, 0.5);
  const group = new Group();
  group.position.set(x, y, 0);
  group.add(bodyMesh, topMesh);
  stage.board.add(group);
  return {
    group,
    x,
    y,
    w,
    h,
    lift(height: number) {
      const raised = Math.max(height, 0.5);
      group.position.z = raised;
      bodyMesh.scale.z = raised;
    },
  };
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

/**
 * The board painted onto one canvas, as it looks on the page: its squares
 * and any SVG layers (lines, bands), in the order the page stacks them.
 */
async function paintBoard(board: HTMLElement | null, origin: DOMRect, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(origin.width * scale));
  canvas.height = Math.max(1, Math.round(origin.height * scale));
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  if (!board) return canvas;
  // SVGs draw as images, which load in the background: start them all, then paint in order.
  const steps: (() => void | Promise<void>)[] = [() => fillBox(context, board, origin, false)];
  for (const child of board.children) {
    if (child.matches(".celebration-effect, .celebration")) continue;
    if (child instanceof SVGSVGElement) {
      const drawn = svgImage(child, origin, board);
      steps.push(async () => (await drawn)?.(context));
      continue;
    }
    if (!(child instanceof HTMLElement)) continue;
    steps.push(() => {
      fillBox(context, child, origin, true);
      for (const inner of child.querySelectorAll<HTMLElement>("*")) if (!inner.closest("svg")) fillBox(context, inner, origin, false);
    });
    for (const svg of child.querySelectorAll("svg")) {
      const drawn = svgImage(svg, origin, board);
      steps.push(async () => (await drawn)?.(context));
    }
    steps.push(() => drawText(context, child, origin));
  }
  for (const step of steps) await step();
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

/**
 * An inline SVG (icon or layer) as an image, with its computed styles
 * written in, ready to draw where it is on the page, turned as the page
 * turns it (to the nearest quarter turn, as icons rest).
 */
function svgImage(svg: SVGSVGElement, origin: DOMRect, board: Element): Promise<((context: CanvasRenderingContext2D) => void) | null> {
  const rect = svg.getBoundingClientRect();
  const style = getComputedStyle(svg);
  const width = parseFloat(style.width) || rect.width;
  const height = parseFloat(style.height) || rect.height;
  if (!width || !height || style.display === "none" || style.visibility === "hidden") return Promise.resolve(null);
  let angle = 0;
  for (let element: Element | null = svg; element && element !== board; element = element.parentElement) {
    const matrix = getComputedStyle(element).transform.match(/^matrix\(([^,]+),\s*([^,]+)/);
    if (matrix) angle += Math.atan2(Number(matrix[2]), Number(matrix[1]));
  }
  angle = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);

  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.style.removeProperty("transform");
  const originals = [svg, ...svg.querySelectorAll("*")];
  const copies = [copy, ...copy.querySelectorAll("*")];
  originals.forEach((original, i) => {
    const computed = getComputedStyle(original);
    const target = copies[i] as SVGElement;
    for (const property of [
      "fill",
      "fill-opacity",
      "stroke",
      "stroke-opacity",
      "stroke-width",
      "stroke-linecap",
      "stroke-linejoin",
      "opacity",
      "vector-effect",
      "font-family",
      "font-size",
      "font-weight",
      "text-anchor",
      "dominant-baseline",
    ])
      target.style.setProperty(property, computed.getPropertyValue(property).replace("currentcolor", computed.color));
    target.setAttribute("color", computed.color);
  });
  copy.style.removeProperty("opacity");
  const markup = new XMLSerializer().serializeToString(copy).replaceAll("currentColor", style.color);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  const opacity = Number(style.opacity) || 1;
  return image
    .decode()
    .then(() => (context: CanvasRenderingContext2D) => {
      context.save();
      context.globalAlpha = opacity;
      context.translate(rect.left - origin.left + rect.width / 2, rect.top - origin.top + rect.height / 2);
      context.rotate(angle);
      context.drawImage(image, -width / 2, -height / 2, width, height);
      context.restore();
    })
    .catch(() => null);
}