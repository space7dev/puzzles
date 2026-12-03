import { createRng } from "../../lib/rng";
import { JIGSAW_LEVELS, colOf, isCorner, isEdgePiece, landing, layoutFor, moveToLayout, rowOf, scatter, tidyOrder, trayGrid } from "./logic";
import type { Difficulty } from "../../types/session";
import type { JigsawGameState, JigsawPiece } from "../../types/jigsaw";

/** Pure state transitions for Jigsaw; the React hook wraps these. */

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
    order,
    elapsed: 0,
    hints: 0,
    status: "playing",
  };
}

export const placedCount = (game: JigsawGameState) => game.pieces.filter((piece) => piece.placed).length;
export const looseOf = (game: JigsawGameState) => game.order.filter((i) => !game.pieces[i].placed);

function withPiece(game: JigsawGameState, index: number, piece: JigsawPiece, extra: Partial<JigsawGameState> = {}): JigsawGameState {
  const pieces = game.pieces.map((p, i) => (i === index ? piece : p));
  // The piece just moved goes on top of the pile.
  const order = [...game.order.filter((i) => i !== index), index];
  const solved = pieces.every((p) => p.placed);
  return { ...game, ...extra, pieces, order, status: solved ? "solved" : "playing" };
}

/** Lets go of a piece with its top-left corner at (x, y) in board units. */
export function dropPiece(game: JigsawGameState, index: number, x: number, y: number): JigsawGameState {
  if (game.status !== "playing" || !game.pieces[index] || game.pieces[index].placed) return game;
  return withPiece(game, index, landing(index, x, y, game.size, layoutFor(game.size, game.wide)));
}

/** Rearranges the loose pieces for the other layout (the screen got wider or narrower). */
export function relayout(game: JigsawGameState, wide: boolean): JigsawGameState {
  if (game.wide === wide) return game;
  const from = layoutFor(game.size, game.wide);
  const to = layoutFor(game.size, wide);
  return { ...game, wide, pieces: game.pieces.map((piece) => moveToLayout(piece, from, to)) };
}

/**
 * The piece a hint places: corners first, then edges, then whichever has
 * the most placed neighbours, so the picture grows from the frame inwards.
 */
export function hintFor(game: JigsawGameState): number {
  if (game.status !== "playing") return -1;
  const n = game.size;
  let best = -1;
  let bestScore = -1;
  game.pieces.forEach((piece, i) => {
    if (piece.placed) return;
    const r = rowOf(i, n);
    const c = colOf(i, n);
    const neighbours = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ].filter(([y, x]) => y >= 0 && y < n && x >= 0 && x < n && game.pieces[y * n + x].placed).length;
    const score = (isCorner(i, n) ? 20 : 0) + (isEdgePiece(i, n) ? 10 : 0) + neighbours * 3;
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
  const n = game.size;
  return withPiece(game, index, { placed: true, x: colOf(index, n), y: rowOf(index, n) }, { hints: game.hints + 1 });
}

/**
 * Lays every loose piece out in the tray in neat rows, edge pieces first,
 * including any left lying on the board.
 */
export function tidyTray(game: JigsawGameState): JigsawGameState {
  if (game.status !== "playing") return game;
  const loose = tidyOrder(looseOf(game), game.size);
  if (!loose.length) return game;
  const spots = trayGrid(loose.length, layoutFor(game.size, game.wide).tray);
  const pieces = [...game.pieces];
  loose.forEach((index, k) => {
    pieces[index] = { placed: false, x: spots[k][0], y: spots[k][1] };
  });
  // Later spots are drawn on top, so a piece never hides the one before it.
  const placed = game.order.filter((i) => game.pieces[i].placed);
  return { ...game, pieces, order: [...placed, ...loose] };
}

export const tick = (game: JigsawGameState): JigsawGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
