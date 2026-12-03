import { createRng, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";
import type { JigsawPiece } from "../../types/jigsaw";

/**
 * Jigsaw: a square picture cut into n×n interlocking pieces. Everything is
 * measured in piece widths ("units"): the board is n×n units with its top
 * left corner at (0, 0), and piece (row, col) belongs at (col, row).
 */

export const JIGSAW_LEVELS: Record<Difficulty, number> = { easy: 4, medium: 6, hard: 8 };

/** How close (in piece widths) a dropped piece must be to its home to snap in. */
export const SNAP = 0.3;

type Point = [number, number];
/** One side between two pieces: which way the tab points, and a little variety. */
export type Edge = { sign: 1 | -1; shift: number; scale: number };
export type Edges = {
  /** horizontal[r][c]: the side along y = r, between rows r-1 and r (r = 1..n-1). */
  horizontal: Edge[][];
  /** vertical[r][c]: the side along x = c, between columns c-1 and c (c = 1..n-1). */
  vertical: Edge[][];
};

/** Every inside side, from the seed: the same seed always cuts the same pieces. */
export function cutEdges(n: number, seed: number): Edges {
  const rng = createRng(seed ^ 0x51a5);
  const edge = (): Edge => ({
    sign: rng() < 0.5 ? 1 : -1,
    shift: (rng() - 0.5) * 0.1,
    scale: 0.9 + rng() * 0.18,
  });
  return {
    horizontal: Array.from({ length: n + 1 }, () => Array.from({ length: n }, edge)),
    vertical: Array.from({ length: n }, () => Array.from({ length: n + 1 }, edge)),
  };
}

/**
 * The classic tab, along a side from t = 0 to t = 1, bulging out by s.
 * Four curves: in to the neck, round the head, and back out.
 */
const TAB: [Point, Point, Point, Point][] = [
  [[0.36, 0], [0.42, 0], [0.45, 0.06], [0.4, 0.12]],
  [[0.4, 0.12], [0.33, 0.21], [0.4, 0.28], [0.5, 0.28]],
  [[0.5, 0.28], [0.6, 0.28], [0.67, 0.21], [0.6, 0.12]],
  [[0.6, 0.12], [0.55, 0.06], [0.58, 0], [0.64, 0]],
];

type Curve = [Point, Point, Point, Point];

/** A side as cubic curves in board units, from `from` along `along`, bulging towards `out`. */
function sideCurves(from: Point, along: Point, out: Point, edge: Edge | null): Curve[] {
  const at = (t: number, s: number): Point => [from[0] + along[0] * t + out[0] * s, from[1] + along[1] * t + out[1] * s];
  const end = at(1, 0);
  if (!edge) return [[from, from, end, end]];
  const place = ([t, s]: Point): Point => at(0.5 + (t - 0.5) * edge.scale + edge.shift, s * edge.scale * edge.sign);
  const curves: Curve[] = TAB.map((curve) => curve.map(place) as Curve);
  const neckIn = curves[0][0];
  const neckOut = curves[curves.length - 1][3];
  return [[from, from, neckIn, neckIn], ...curves, [neckOut, neckOut, end, end]];
}

const reversed = (curves: Curve[]): Curve[] => [...curves].reverse().map(([a, b, c, d]) => [d, c, b, a]);
const num = (value: number) => Number(value.toFixed(3)).toString();

/**
 * The outline of piece (row, col), drawn in its own units: its square runs
 * from (0, 0) to (1, 1), and tabs stick out up to about 0.3 beyond that.
 */
export function piecePath(n: number, edges: Edges, row: number, col: number): string {
  const top = row > 0 ? edges.horizontal[row][col] : null;
  const bottom = row < n - 1 ? edges.horizontal[row + 1][col] : null;
  const left = col > 0 ? edges.vertical[row][col] : null;
  const right = col < n - 1 ? edges.vertical[row][col + 1] : null;
  const sides = [
    sideCurves([col, row], [1, 0], [0, 1], top),
    sideCurves([col + 1, row], [0, 1], [1, 0], right),
    reversed(sideCurves([col, row + 1], [1, 0], [0, 1], bottom)),
    reversed(sideCurves([col, row], [0, 1], [1, 0], left)),
  ].flat();
  const local = ([x, y]: Point) => `${num(x - col)} ${num(y - row)}`;
  return `M${local(sides[0][0])}${sides.map(([, c1, c2, to]) => `C${local(c1)} ${local(c2)} ${local(to)}`).join("")}Z`;
}

export const rowOf = (piece: number, n: number) => Math.floor(piece / n);
export const colOf = (piece: number, n: number) => piece % n;

/** Pieces with a straight side, and corners with two. */
export const isEdgePiece = (piece: number, n: number) => {
  const r = rowOf(piece, n);
  const c = colOf(piece, n);
  return r === 0 || c === 0 || r === n - 1 || c === n - 1;
};
export const isCorner = (piece: number, n: number) => {
  const r = rowOf(piece, n);
  const c = colOf(piece, n);
  return (r === 0 || r === n - 1) && (c === 0 || c === n - 1);
};

export type Rect = { x: number; y: number; w: number; h: number };
export type Layout = { board: Rect; tray: Rect; view: Rect; wide: boolean };

/** Room around the edge for tabs and for picking up pieces at the rim. */
const MARGIN = 0.4;
const GAP = 0.7;

/**
 * Where the board and the tray of loose pieces go. Wide screens put the
 * tray beside the board, narrow ones below it.
 */
export function layoutFor(n: number, wide: boolean): Layout {
  const board = { x: 0, y: 0, w: n, h: n };
  const tray = wide
    ? { x: n + GAP, y: 0, w: Math.max(3, Math.round(n * 0.8)), h: n }
    : { x: 0, y: n + GAP, w: n, h: Math.max(3, Math.round(n * 0.75)) };
  const right = tray.x + tray.w;
  const bottom = tray.y + tray.h;
  return { board, tray, view: { x: -MARGIN, y: -MARGIN, w: right + 2 * MARGIN, h: bottom + 2 * MARGIN }, wide };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const inside = ([x, y]: Point, rect: Rect) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;

/** Where a piece is drawn: the top-left corner of its square, in board units. */
export function positionOf(piece: JigsawPiece, index: number, n: number): Point {
  return piece.placed ? [colOf(index, n), rowOf(index, n)] : [piece.x, piece.y];
}

/** Keeps a piece's square inside the play area. */
export function keepInView(x: number, y: number, layout: Layout): Point {
  const { view } = layout;
  return [clamp(x, view.x, view.x + view.w - 1), clamp(y, view.y, view.y + view.h - 1)];
}

/**
 * Where a piece lands when let go with its top-left corner at (x, y): home,
 * if it's close enough to snap in, or else right where it was let go.
 */
export function landing(index: number, x: number, y: number, n: number, layout: Layout): JigsawPiece {
  const home: Point = [colOf(index, n), rowOf(index, n)];
  if (Math.abs(x - home[0]) <= SNAP && Math.abs(y - home[1]) <= SNAP) return { placed: true, x: home[0], y: home[1] };
  const [kx, ky] = keepInView(x, y, layout);
  return { placed: false, x: kx, y: ky };
}

/**
 * Moves a loose piece from one layout to the other (the screen got wider or
 * narrower): pieces in the old tray go to the same spot in the new tray;
 * pieces on the board stay; anything else is kept in view.
 */
export function moveToLayout(piece: JigsawPiece, from: Layout, to: Layout): JigsawPiece {
  if (piece.placed) return piece;
  const centre: Point = [piece.x + 0.5, piece.y + 0.5];
  if (inside(centre, from.tray)) {
    const fx = (centre[0] - from.tray.x) / from.tray.w;
    const fy = (centre[1] - from.tray.y) / from.tray.h;
    const [x, y] = keepInView(to.tray.x + fx * to.tray.w - 0.5, to.tray.y + fy * to.tray.h - 0.5, to);
    return { placed: false, x, y };
  }
  const [x, y] = keepInView(piece.x, piece.y, to);
  return { placed: false, x, y };
}

/** Loose pieces laid out in the tray in rows: edge pieces first, then the rest. */
export function tidyOrder(loose: number[], n: number): number[] {
  return [...loose].sort((a, b) => Number(isEdgePiece(b, n)) - Number(isEdgePiece(a, n)) || a - b);
}

/**
 * Spots (top-left corners) for `count` pieces in the tray, row by row from
 * the top. Pieces sit a little apart when there's room and overlap evenly
 * when there isn't.
 */
export function trayGrid(count: number, tray: Rect): Point[] {
  const room = { w: Math.max(0, tray.w - 1), h: Math.max(0, tray.h - 1) };
  const cols = Math.max(1, Math.floor(room.w / 1.2) + 1);
  const rows = Math.max(1, Math.ceil(count / cols));
  const across = cols > 1 ? room.w / (cols - 1) : 0;
  const down = rows > 1 ? Math.min(1.3, room.h / (rows - 1)) : 0;
  return Array.from({ length: count }, (_, i) => [tray.x + (i % cols) * across, tray.y + Math.floor(i / cols) * down]);
}

/** Loose pieces scattered over the tray in a random pile. */
export function scatter(count: number, rng: Rng, tray: Rect): JigsawPiece[] {
  return Array.from({ length: count }, () => ({
    placed: false,
    x: tray.x + rng() * Math.max(0, tray.w - 1),
    y: tray.y + rng() * Math.max(0, tray.h - 1),
  }));
}
