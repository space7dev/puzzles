import { adjacent, colOf, generateDots, rowOf } from "./logic";
import type { Difficulty } from "../../types/session";
import type { DotsGameState } from "../../types/dots";

/** Pure state transitions for Link the Dots; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

/** A line being drawn: which pair, and its squares from the dot it started at. */
export type Stroke = { pair: number; path: number[] };

export function newDots(difficulty: Difficulty, seed: number): DotsGameState {
  const { size, pairs, solution } = generateDots(difficulty, seed);
  return {
    difficulty,
    size,
    seed,
    pairs,
    solution,
    paths: pairs.map(() => []),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

/** The pair whose dot is on each square, or -1. */
export function dotsOf(game: DotsGameState): number[] {
  const out = Array<number>(game.size * game.size).fill(-1);
  game.pairs.forEach(([a, b], pair) => {
    out[a] = pair;
    out[b] = pair;
  });
  return out;
}

/** The pair whose line covers each square (dots included), or -1. */
export function ownersOf(game: DotsGameState, paths = game.paths): number[] {
  const out = dotsOf(game);
  paths.forEach((path, pair) => path.forEach((cell) => (out[cell] = pair)));
  return out;
}

/** True when a line runs from one of the pair's dots all the way to the other. */
export function isLinked(game: DotsGameState, pair: number, path = game.paths[pair]): boolean {
  const [a, b] = game.pairs[pair];
  return path.length > 1 && ((path[0] === a && path[path.length - 1] === b) || (path[0] === b && path[path.length - 1] === a));
}

export const linkedCount = (game: DotsGameState, paths = game.paths) =>
  paths.filter((path, pair) => isLinked(game, pair, path)).length;

/** Squares covered by a dot or a line. */
export const filledCount = (game: DotsGameState, paths = game.paths) =>
  ownersOf(game, paths).filter((owner) => owner >= 0).length;

const isSolved = (game: DotsGameState, paths: number[][]) =>
  linkedCount(game, paths) === game.pairs.length && filledCount(game, paths) === game.size * game.size;

const samePath = (a: number[], b: number[]) =>
  a.length === b.length && (a.every((cell, i) => cell === b[i]) || a.every((cell, i) => cell === b[b.length - 1 - i]));
const samePaths = (a: number[][], b: number[][]) => a.every((path, i) => path.length === b[i].length && path.every((c, j) => c === b[i][j]));

/** Starts a line at a square: a dot starts that pair afresh; a line square picks the line up there. */
export function beginStroke(game: DotsGameState, cell: number): Stroke | null {
  if (game.status !== "playing" || cell < 0 || cell >= game.size * game.size) return null;
  const dot = dotsOf(game)[cell];
  if (dot >= 0) return { pair: dot, path: [cell] };
  const pair = game.paths.findIndex((path) => path.includes(cell));
  if (pair < 0) return null;
  const path = game.paths[pair];
  return { pair, path: path.slice(0, path.indexOf(cell) + 1) };
}

/**
 * Moves a line's end one square. Going back over the line rubs it out to
 * there; a finished line goes no further; other pairs' dots are walls.
 * Another pair's line is simply crossed: it's cut where this one passes
 * (see `withStroke`). Returns the same array when nothing changes.
 */
export function stepStroke(game: DotsGameState, stroke: Stroke, cell: number): number[] {
  const { pair, path } = stroke;
  const end = path[path.length - 1];
  if (!adjacent(end, cell, game.size)) return path;
  const back = path.indexOf(cell);
  if (back >= 0) return path.slice(0, back + 1);
  if (isLinked(game, pair, path)) return path;
  const dot = dotsOf(game)[cell];
  if (dot >= 0 && dot !== pair) return path;
  return [...path, cell];
}

/**
 * Extends a line towards any square, one neighbouring square at a time (so a
 * quick drag that skips squares still draws a proper line). Stops early at
 * anything in the way.
 */
export function strokeTowards(game: DotsGameState, stroke: Stroke, cell: number): number[] {
  const n = game.size;
  let path = stroke.path;
  for (let guard = 0; guard < 4 * n; guard++) {
    const end = path[path.length - 1];
    if (end === cell) break;
    const dr = rowOf(cell, n) - rowOf(end, n);
    const dc = colOf(cell, n) - colOf(end, n);
    const next =
      Math.abs(dr) >= Math.abs(dc) ? end + Math.sign(dr) * n : end + Math.sign(dc);
    const moved = stepStroke(game, { pair: stroke.pair, path }, next);
    if (moved === path) break;
    path = moved;
  }
  return path;
}

/** Every line with this stroke drawn in: other lines are cut where it crosses them. */
export function withStroke(paths: number[][], { pair, path }: Stroke): number[][] {
  const taken = new Set(path);
  return paths.map((line, other) => {
    if (other === pair) return path;
    const cut = line.findIndex((cell) => taken.has(cell));
    return cut < 0 ? line : line.slice(0, cut);
  });
}

/** A line that is only its own dot isn't drawn at all. */
const tidy = (paths: number[][]) => paths.map((path) => (path.length < 2 ? [] : path));

/** Applies new lines as one undoable step. */
function commit(game: DotsGameState, paths: number[][], extra: Partial<DotsGameState> = {}): DotsGameState {
  return {
    ...game,
    ...extra,
    paths,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), game.paths],
    status: isSolved(game, paths) ? "solved" : "playing",
  };
}

/** Finishes a stroke. A tap on a dot (a stroke that went nowhere) clears that pair's line. */
export function commitStroke(game: DotsGameState, stroke: Stroke): DotsGameState {
  if (game.status !== "playing") return game;
  const paths = tidy(withStroke(game.paths, stroke));
  return samePaths(paths, game.paths) ? game : commit(game, paths);
}

export function clearPair(game: DotsGameState, pair: number): DotsGameState {
  if (game.status !== "playing" || pair < 0 || !game.paths[pair]?.length) return game;
  return commit(game, game.paths.map((path, i) => (i === pair ? [] : path)));
}

export function clearAll(game: DotsGameState): DotsGameState {
  if (game.status !== "playing" || game.paths.every((path) => !path.length)) return game;
  return commit(game, game.paths.map(() => []));
}

export function undo(game: DotsGameState): DotsGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  return {
    ...game,
    paths: game.history[game.history.length - 1],
    history: game.history.slice(0, -1),
    moves: game.moves + 1,
  };
}

/**
 * The pair a hint draws: one whose line isn't the answer yet. A line already
 * heading the right way is finished first; otherwise the shortest answer.
 */
export function hintFor(game: DotsGameState): number {
  if (game.status !== "playing") return -1;
  const wrong = game.pairs.map((_, pair) => pair).filter((pair) => !samePath(game.paths[pair], game.solution[pair]));
  const onTrack = wrong.find((pair) => {
    const path = game.paths[pair];
    const answer = path[0] === game.solution[pair][0] ? game.solution[pair] : [...game.solution[pair]].reverse();
    return path.length > 1 && path.every((cell, i) => cell === answer[i]);
  });
  if (onTrack !== undefined) return onTrack;
  return wrong.sort((a, b) => game.solution[a].length - game.solution[b].length)[0] ?? -1;
}

/** Draws one pair's answer, cutting any line in its way. */
export function applyHint(game: DotsGameState): DotsGameState {
  const pair = hintFor(game);
  if (pair < 0) return game;
  const paths = tidy(withStroke(game.paths, { pair, path: game.solution[pair] }));
  return commit(game, paths, { hints: game.hints + 1 });
}

export const tick = (game: DotsGameState): DotsGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
