import { createRng, shuffled, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

/**
 * Link the Dots: join every pair of matching dots with a path through
 * neighbouring squares. Paths can't cross or share a square, and together
 * they must fill the whole board.
 */

/** Board size, and how many pairs of dots it may have. */
export const DOTS_LEVELS: Record<Difficulty, { size: number; pairs: [number, number] }> = {
  easy: { size: 5, pairs: [4, 5] },
  medium: { size: 7, pairs: [6, 8] },
  hard: { size: 9, pairs: [9, 11] },
};
/** Colours on the board; the largest boards can use all of them. */
export const MAX_PAIRS = 11;

export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;

/** Squares up, down, left and right of a cell. */
export function neighbours(cell: number, n: number): number[] {
  const r = rowOf(cell, n);
  const c = colOf(cell, n);
  const out: number[] = [];
  if (r > 0) out.push(cell - n);
  if (c < n - 1) out.push(cell + 1);
  if (r < n - 1) out.push(cell + n);
  if (c > 0) out.push(cell - 1);
  return out;
}

export const adjacent = (a: number, b: number, n: number) =>
  (rowOf(a, n) === rowOf(b, n) && Math.abs(a - b) === 1) || Math.abs(a - b) === n;

/**
 * True when `paths` is a full answer for these dots: path i runs between
 * the two dots of pair i through neighbouring squares, and the paths
 * together cover every square exactly once.
 */
export function isFullSolution(pairs: [number, number][], paths: number[][], n: number): boolean {
  if (paths.length !== pairs.length) return false;
  const seen = new Set<number>();
  for (let i = 0; i < pairs.length; i++) {
    const path = paths[i];
    const [a, b] = pairs[i];
    if (!path || path.length < 2) return false;
    const ends = [path[0], path[path.length - 1]];
    if (!((ends[0] === a && ends[1] === b) || (ends[0] === b && ends[1] === a))) return false;
    for (let k = 0; k < path.length; k++) {
      const cell = path[k];
      if (!Number.isInteger(cell) || cell < 0 || cell >= n * n || seen.has(cell)) return false;
      if (k && !adjacent(path[k - 1], cell, n)) return false;
      seen.add(cell);
    }
  }
  return seen.size === n * n;
}

/**
 * True when two paths could join end to end (the last square of `a` next
 * to the first of `b`) without the joined path touching itself anywhere
 * else. Paths that run alongside themselves almost always leave a second
 * way to fill the board, so the generator never makes them.
 */
function joinsCleanly(a: number[], b: number[], n: number): boolean {
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      if (i === a.length - 1 && j === 0) continue;
      if (adjacent(a[i], b[j], n)) return false;
    }
  return true;
}

/**
 * Splits the board into winding paths that never touch themselves. Starts
 * from random dominoes (plus the odd single square), then keeps joining the
 * shortest path to a neighbouring path end, as long as the result doesn't
 * touch itself, until `target` paths are left or nothing more can join.
 */
export function joinedPaths(n: number, target: number, rng: Rng): number[][] {
  const owner = Array<number>(n * n).fill(-1);
  const paths: number[][] = [];
  for (const cell of shuffled([...Array(n * n).keys()], rng)) {
    if (owner[cell] >= 0) continue;
    const free = neighbours(cell, n).filter((m) => owner[m] < 0);
    const path = free.length ? [cell, free[Math.floor(rng() * free.length)]] : [cell];
    for (const c of path) owner[c] = paths.length;
    paths.push(path);
  }
  const alive = paths.map(() => true);
  const stuck = new Set<number>();
  let count = paths.length;
  while (count > target) {
    let i = -1;
    paths.forEach((path, x) => {
      if (!alive[x] || stuck.has(x)) return;
      if (i < 0 || path.length < paths[i].length || (path.length === paths[i].length && rng() < 0.5)) i = x;
    });
    if (i < 0) break;
    const path = paths[i];
    // Ways to join: which end of this path, which path, and which of its ends.
    const options: [number, boolean, boolean][] = [];
    for (const fromStart of path.length === 1 ? [true] : [true, false]) {
      const end = fromStart ? path[0] : path[path.length - 1];
      for (const m of neighbours(end, n)) {
        const j = owner[m];
        if (j === i) continue;
        const other = paths[j];
        if (other[0] === m) options.push([j, fromStart, true]);
        if (other.length > 1 && other[other.length - 1] === m) options.push([j, fromStart, false]);
      }
    }
    let joined = false;
    for (const [j, fromStart, toStart] of shuffled(options, rng)) {
      const a = fromStart ? [...path].reverse() : path;
      const b = toStart ? paths[j] : [...paths[j]].reverse();
      if (!joinsCleanly(a, b, n)) continue;
      paths[i] = [...a, ...b];
      for (const c of paths[i]) owner[c] = i;
      alive[j] = false;
      paths[j] = [];
      count--;
      joined = true;
      break;
    }
    if (joined) stuck.clear();
    else stuck.add(i);
  }
  return paths.filter((_, x) => alive[x]);
}

export type SolveResult = {
  solutions: number;
  complete: boolean;
  /** The answers found, one path per pair, each from its first dot. */
  found: number[][][];
};

/**
 * Counts answers (stopping at `limit`) by growing paths from both of their
 * dots, one square at a time, always at the path end with the fewest
 * choices. Gives up after `budget` steps; `complete` says whether the count
 * is certain.
 *
 * Pruning: every empty square must still have two ways in and out (it will
 * be the middle of some path); every unfinished pair's two ends must still
 * be able to meet through empty squares; and every pocket of empty squares
 * must be one that some unfinished pair can pass through.
 */
export function countSolutions(
  pairs: [number, number][],
  n: number,
  limit = 2,
  budget = 400_000,
): SolveResult {
  const total = n * n;
  const k = pairs.length;
  const occ = Array<number>(total).fill(-1);
  /** The two growing ends of each pair: [from the first dot, from the second]. */
  const tips = pairs.map(([a, b]) => [a, b]);
  const trails = pairs.map(([a, b]) => [[a], [b]]);
  const done = Array<boolean>(k).fill(false);
  pairs.forEach(([a, b], i) => {
    occ[a] = i;
    occ[b] = i;
  });
  const near = Array.from({ length: total }, (_, cell) => neighbours(cell, n));
  let empty = total - 2 * k;
  const found: number[][][] = [];
  let solutions = 0;
  let steps = 0;
  let gaveUp = false;
  const pocketOf = Array<number>(total).fill(-1);
  const stack: number[] = [];

  const isTip = (cell: number) => {
    const c = occ[cell];
    return c >= 0 && !done[c] && (tips[c][0] === cell || tips[c][1] === cell);
  };

  function feasible(): boolean {
    for (let cell = 0; cell < total; cell++) {
      if (occ[cell] >= 0) continue;
      let ways = 0;
      for (const m of near[cell]) if (occ[m] < 0 || isTip(m)) ways++;
      if (ways < 2) return false;
    }
    pocketOf.fill(-1);
    let pockets = 0;
    for (let cell = 0; cell < total; cell++) {
      if (occ[cell] >= 0 || pocketOf[cell] >= 0) continue;
      pocketOf[cell] = pockets;
      stack.push(cell);
      while (stack.length) {
        const x = stack.pop()!;
        for (const m of near[x])
          if (occ[m] < 0 && pocketOf[m] < 0) {
            pocketOf[m] = pockets;
            stack.push(m);
          }
      }
      pockets++;
    }
    const served = Array<boolean>(pockets).fill(false);
    for (let c = 0; c < k; c++) {
      if (done[c]) continue;
      const [a, b] = tips[c];
      let meet = adjacent(a, b, n);
      for (const m of near[a]) {
        if (occ[m] >= 0) continue;
        const pocket = pocketOf[m];
        if (near[b].some((t) => occ[t] < 0 && pocketOf[t] === pocket)) {
          served[pocket] = true;
          meet = true;
        }
      }
      if (!meet) return false;
    }
    return served.every(Boolean);
  }

  function search() {
    if (solutions >= limit || gaveUp) return;
    if (++steps > budget) {
      gaveUp = true;
      return;
    }
    // The growing end with the fewest moves.
    let pair = -1;
    let side = 0;
    let options: number[] = [];
    for (let c = 0; c < k && options.length !== 1; c++) {
      if (done[c]) continue;
      for (const s of [0, 1]) {
        const other = tips[c][1 - s];
        const moves = near[tips[c][s]].filter((m) => occ[m] < 0 || m === other);
        if (pair < 0 || moves.length < options.length) {
          pair = c;
          side = s;
          options = moves;
          if (moves.length <= 1) break;
        }
      }
    }
    if (pair < 0) {
      if (empty === 0) {
        solutions++;
        found.push(trails.map(([from, to]) => [...from, ...[...to].reverse()]));
      }
      return;
    }
    const c = pair;
    const from = tips[c][side];
    for (const m of options) {
      if (m === tips[c][1 - side]) {
        done[c] = true;
        if (feasible()) search();
        done[c] = false;
      } else {
        occ[m] = c;
        tips[c][side] = m;
        trails[c][side].push(m);
        empty--;
        if (feasible()) search();
        empty++;
        trails[c][side].pop();
        tips[c][side] = from;
        occ[m] = -1;
      }
      if (solutions >= limit || gaveUp) return;
    }
  }

  if (feasible()) search();
  return { solutions, complete: !gaveUp, found };
}

export type DotsPuzzle = { size: number; pairs: [number, number][]; solution: number[][] };

/**
 * A board with exactly one answer. Candidate boards are cheap, so any with a
 * path shorter than three squares, or the wrong number of pairs, is simply
 * skipped; the solver then confirms that nothing else fills the board. Dots
 * are numbered in reading order of their first dot.
 */
export function generateDots(difficulty: Difficulty, seed: number): DotsPuzzle {
  const { size: n, pairs: [fewest, most] } = DOTS_LEVELS[difficulty];
  const rng = createRng(seed);
  for (;;) {
    const paths = joinedPaths(n, fewest, rng);
    if (paths.length > most || paths.some((path) => path.length < 3)) continue;
    const solution = paths
      .map((path) => (path[0] < path[path.length - 1] ? path : [...path].reverse()))
      .sort((x, y) => x[0] - y[0]);
    const pairs = solution.map((path) => [path[0], path[path.length - 1]] as [number, number]);
    const result = countSolutions(pairs, n, 2, 60_000);
    if (result.complete && result.solutions === 1) return { size: n, pairs, solution };
  }
}
