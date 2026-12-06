import { createRng } from "../../lib/rng";
import {
  JIGSAW_LEVELS,
  SNAP,
  colOf,
  isCorner,
  isEdgePiece,
  layoutFor,
  rowOf,
  scatter,
  tidyOrder,
  trayGrid,
  type Layout,
  type Rect,
} from "./logic";
import type { Difficulty } from "../../types/session";
import type { JigsawGameState, JigsawPiece } from "../../types/jigsaw";

/**
 * Pure state transitions for Jigsaw; the React hook wraps these.
 *
 * Loose pieces that have been fitted together form a group: they share a
 * group id, keep their exact places relative to each other, and move as
 * one. A piece on its own is a group of one.
 */

/** `wide`: lay the pile out for a tray beside the board (else below it). */
export function newJigsaw(
  difficulty: Difficulty,
  seed: number,
  picture: { id: string; name: string },
  wide = true,
): JigsawGameState {
  const size = JIGSAW_LEVELS[difficulty];
  const rng = createRng(seed);
  const pieces = scatter(size * size, rng, layoutFor(size, wide).tray);
  // A random pile: shuffle the stacking order.
  const order = pieces.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    difficulty,
    size,
    seed,
    pictureId: picture.id,
    pictureName: picture.name,
    wide,
    pieces,
    groups: pieces.map((_, i) => i),
    order,
    elapsed: 0,
    hints: 0,
    status: "playing",
  };
}

export const placedCount = (game: JigsawGameState) => game.pieces.filter((piece) => piece.placed).length;
export const looseOf = (game: JigsawGameState) => game.order.filter((i) => !game.pieces[i].placed);

/** The loose pieces fitted together with `index` (including itself), in stacking order. */
export function groupOf(game: JigsawGameState, index: number): number[] {
  if (game.pieces[index]?.placed) return [index];
  const group = game.groups[index];
  return game.order.filter((i) => !game.pieces[i].placed && game.groups[i] === group);
}

const neighboursOf = (index: number, n: number) => {
  const r = rowOf(index, n);
  const c = colOf(index, n);
  return [
    r > 0 ? index - n : -1,
    r < n - 1 ? index + n : -1,
    c > 0 ? index - 1 : -1,
    c < n - 1 ? index + 1 : -1,
  ].filter((i) => i >= 0);
};

/** How far a group may move and still have every piece inside `area`. */
function clampShift(pieces: JigsawPiece[], members: number[], dx: number, dy: number, area: Rect): [number, number] {
  const xs = members.map((i) => pieces[i].x + dx);
  const ys = members.map((i) => pieces[i].y + dy);
  const fix = (low: number, high: number, min: number, max: number) =>
    low < min ? min - low : high > max ? max - high : 0;
  return [
    dx + fix(Math.min(...xs), Math.max(...xs), area.x, area.x + area.w - 1),
    dy + fix(Math.min(...ys), Math.max(...ys), area.y, area.y + area.h - 1),
  ];
}

const shifted = (pieces: JigsawPiece[], members: number[], dx: number, dy: number) => {
  const next = [...pieces];
  for (const i of members) next[i] = { placed: false, x: pieces[i].x + dx, y: pieces[i].y + dy };
  return next;
};

/** Raises pieces to the top of the pile, keeping their order among themselves. */
const raised = (order: number[], members: number[]) => {
  const lifted = new Set(members);
  return [...order.filter((i) => !lifted.has(i)), ...order.filter((i) => lifted.has(i))];
};

function finish(game: JigsawGameState, pieces: JigsawPiece[], groups: number[], order: number[], extra: Partial<JigsawGameState> = {}) {
  const solved = pieces.every((p) => p.placed);
  return { ...game, ...extra, pieces, groups, order, status: solved ? ("solved" as const) : ("playing" as const) };
}

/** Puts a whole group in its home on the board. */
function placeGroup(game: JigsawGameState, members: number[], extra: Partial<JigsawGameState> = {}) {
  const n = game.size;
  const pieces = [...game.pieces];
  const groups = [...game.groups];
  for (const i of members) {
    pieces[i] = { placed: true, x: colOf(i, n), y: rowOf(i, n) };
    groups[i] = i;
  }
  return finish(game, pieces, groups, raised(game.order, members), extra);
}

/**
 * Lets go of a piece with its top-left corner at (x, y), in board units.
 * Its whole group moves with it. Then, in order:
 * - if any of its pieces is close to home, the whole group goes in place;
 * - otherwise it fits onto any loose neighbour it has been dropped next to
 *   (matching sides, lined up within the snap distance): the dropped group
 *   slides into line with the first, and any others that line up join too.
 */
export function dropPiece(game: JigsawGameState, index: number, x: number, y: number): JigsawGameState {
  if (game.status !== "playing" || !game.pieces[index] || game.pieces[index].placed) return game;
  const n = game.size;
  const layout = layoutFor(n, game.wide);
  let members = groupOf(game, index);
  const [dx, dy] = clampShift(game.pieces, members, x - game.pieces[index].x, y - game.pieces[index].y, layout.view);
  let pieces = shifted(game.pieces, members, dx, dy);

  const near = (i: number) => Math.abs(pieces[i].x - colOf(i, n)) <= SNAP && Math.abs(pieces[i].y - rowOf(i, n)) <= SNAP;
  if (members.some(near)) return placeGroup({ ...game, pieces }, members);

  const groups = [...game.groups];
  const id = groups[index];
  let joinedAny = false;
  for (let guard = 0; guard < n * n; guard++) {
    let found: { other: number; ox: number; oy: number } | null = null;
    for (const i of members) {
      for (const j of neighboursOf(i, n)) {
        if (pieces[j].placed || groups[j] === id) continue;
        // Where j would be if it fitted against i.
        const ox = pieces[i].x + colOf(j, n) - colOf(i, n) - pieces[j].x;
        const oy = pieces[i].y + rowOf(j, n) - rowOf(i, n) - pieces[j].y;
        if (Math.abs(ox) <= SNAP && Math.abs(oy) <= SNAP) {
          found = { other: j, ox, oy };
          break;
        }
      }
      if (found) break;
    }
    if (!found) break;
    const other = groupOf({ ...game, pieces, groups }, found.other);
    if (!joinedAny) {
      // The first fit: the dropped group slides into line.
      pieces = shifted(pieces, members, -found.ox, -found.oy);
    } else {
      // Further fits: the other group slides into line with the one we've built.
      pieces = shifted(pieces, other, found.ox, found.oy);
    }
    for (const i of other) groups[i] = id;
    members = [...members, ...other];
    joinedAny = true;
  }
  // A group built up against the board might now reach home.
  if (joinedAny && members.some(near)) return placeGroup({ ...game, pieces, groups }, members);
  // Keep the joined group in view.
  const [fx, fy] = clampShift(pieces, members, 0, 0, layout.view);
  if (fx || fy) pieces = shifted(pieces, members, fx, fy);
  return finish(game, pieces, groups, raised(game.order, members));
}

/**
 * Rearranges the loose pieces for the other layout (the screen got wider
 * or narrower). Each group moves as one: groups in the old tray go to the
 * same spot in the new tray, groups elsewhere stay put (within view).
 */
export function relayout(game: JigsawGameState, wide: boolean): JigsawGameState {
  if (game.wide === wide) return game;
  const n = game.size;
  const from = layoutFor(n, game.wide);
  const to = layoutFor(n, wide);
  let pieces = [...game.pieces];
  const done = new Set<number>();
  for (const index of looseOf(game)) {
    if (done.has(index)) continue;
    const members = groupOf(game, index);
    members.forEach((i) => done.add(i));
    const cx = members.reduce((sum, i) => sum + pieces[i].x + 0.5, 0) / members.length;
    const cy = members.reduce((sum, i) => sum + pieces[i].y + 0.5, 0) / members.length;
    const t = from.tray;
    const inTray = cx >= t.x && cx <= t.x + t.w && cy >= t.y && cy <= t.y + t.h;
    const [dx, dy] = inTray
      ? [to.tray.x + ((cx - t.x) / t.w) * to.tray.w - cx, to.tray.y + ((cy - t.y) / t.h) * to.tray.h - cy]
      : [0, 0];
    const [sx, sy] = clampShift(pieces, members, dx, dy, to.view);
    pieces = shifted(pieces, members, sx, sy);
  }
  return { ...game, wide, pieces };
}

/**
 * The piece a hint places: corners first, then edges, then whichever has
 * the most placed neighbours, so the picture grows from the frame inwards.
 * (Its whole group goes in with it.)
 */
export function hintFor(game: JigsawGameState): number {
  if (game.status !== "playing") return -1;
  const n = game.size;
  let best = -1;
  let bestScore = -1;
  game.pieces.forEach((piece, i) => {
    if (piece.placed) return;
    const placedNeighbours = neighboursOf(i, n).filter((j) => game.pieces[j].placed).length;
    const score = (isCorner(i, n) ? 20 : 0) + (isEdgePiece(i, n) ? 10 : 0) + placedNeighbours * 3;
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

export function applyHint(game: JigsawGameState): JigsawGameState {
  const index = hintFor(game);
  if (index < 0) return game;
  return placeGroup(game, groupOf(game, index), { hints: game.hints + 1 });
}

/**
 * Lays the single loose pieces out in the tray in neat rows, edge pieces
 * first, including any left lying on the board. Pieces already fitted
 * together stay where they are.
 */
export function tidyTray(game: JigsawGameState): JigsawGameState {
  if (game.status !== "playing") return game;
  const singles = looseOf(game).filter((i) => groupOf(game, i).length === 1);
  const sorted = tidyOrder(singles, game.size);
  if (!sorted.length) return game;
  const layout: Layout = layoutFor(game.size, game.wide);
  const spots = trayGrid(sorted.length, layout.tray);
  const pieces = [...game.pieces];
  sorted.forEach((index, k) => {
    pieces[index] = { placed: false, x: spots[k][0], y: spots[k][1] };
  });
  // Later spots are drawn on top, so a piece never hides the one before it.
  const rest = game.order.filter((i) => !singles.includes(i));
  return { ...game, pieces, order: [...rest, ...sorted] };
}

export const tick = (game: JigsawGameState): JigsawGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
