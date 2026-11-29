import { createRng, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

export const NONOGRAM_SIZES: Record<Difficulty, number> = {
  easy: 5,
  medium: 10,
  hard: 15,
};

/** Solver cell knowledge: -1 unknown, 0 empty, 1 filled. */
export type Known = -1 | 0 | 1;

/** Lengths of the filled runs in a line; [] for an empty line. */
export function cluesOf(line: readonly boolean[]): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const filled of line) {
    if (filled) run++;
    else if (run) {
      clues.push(run);
      run = 0;
    }
  }
  if (run) clues.push(run);
  return clues;
}

export const rowOfGrid = <T>(grid: readonly T[], size: number, r: number) =>
  grid.slice(r * size, r * size + size);
export const colOfGrid = <T>(grid: readonly T[], size: number, c: number) =>
  Array.from({ length: size }, (_, r) => grid[r * size + c]);

export function cluesFor(solution: readonly boolean[], size: number) {
  return {
    rows: Array.from({ length: size }, (_, r) =>
      cluesOf(rowOfGrid(solution, size, r)),
    ),
    cols: Array.from({ length: size }, (_, c) =>
      cluesOf(colOfGrid(solution, size, c)),
    ),
  };
}

/**
 * Exact line solver: finds every cell that is filled (or empty) in *all*
 * arrangements of `clues` consistent with what's known. Returns null if no
 * arrangement fits. Dynamic programming over (position, block).
 */
export function solveLine(
  clues: readonly number[],
  known: readonly Known[],
): Known[] | null {
  const n = known.length;
  const k = clues.length;
  // fits[pos][j]: cells pos..n-1 can hold blocks j..k-1.
  const memo = new Map<number, boolean>();
  const blockFits = (pos: number, len: number) => {
    if (pos + len > n) return false;
    for (let i = pos; i < pos + len; i++) if (known[i] === 0) return false;
    return pos + len === n || known[pos + len] !== 1;
  };
  const fits = (pos: number, j: number): boolean => {
    if (pos >= n) return j === k;
    const key = pos * 32 + j;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    let result: boolean;
    if (j === k) {
      result = true;
      for (let i = pos; i < n; i++) if (known[i] === 1) result = false;
    } else {
      result =
        (known[pos] !== 1 && fits(pos + 1, j)) ||
        (blockFits(pos, clues[j]) && fits(pos + clues[j] + 1, j + 1));
    }
    memo.set(key, result);
    return result;
  };
  if (!fits(0, 0)) return null;

  const canFill = Array(n).fill(false);
  const canEmpty = Array(n).fill(false);
  const seen = new Set<number>();
  const visit = (pos: number, j: number) => {
    if (pos >= n) return;
    const key = pos * 32 + j;
    if (seen.has(key)) return;
    seen.add(key);
    if (j === k) {
      for (let i = pos; i < n; i++) canEmpty[i] = true;
      return;
    }
    if (known[pos] !== 1 && fits(pos + 1, j)) {
      canEmpty[pos] = true;
      visit(pos + 1, j);
    }
    const len = clues[j];
    if (blockFits(pos, len) && fits(pos + len + 1, j + 1)) {
      for (let i = pos; i < pos + len; i++) canFill[i] = true;
      if (pos + len < n) canEmpty[pos + len] = true;
      visit(pos + len + 1, j + 1);
    }
  };
  visit(0, 0);
  return known.map((value, i) =>
    value !== -1 ? value : canFill[i] && !canEmpty[i] ? 1 : !canFill[i] ? 0 : -1,
  );
}

/**
 * Repeats line solving over rows and columns until nothing changes.
 * `solved` means every cell was determined, which proves the puzzle has
 * exactly one solution and needs no guessing.
 */
export function lineSolve(
  rows: readonly number[][],
  cols: readonly number[][],
  start?: readonly Known[],
  maxPasses = Infinity,
): { grid: Known[]; solved: boolean; contradiction: boolean } {
  const size = rows.length;
  const grid: Known[] = start ? [...start] : Array(size * size).fill(-1);
  const rowQueue = new Set(rows.keys());
  const colQueue = new Set(cols.keys());
  for (let pass = 0; pass < maxPasses && (rowQueue.size || colQueue.size); pass++) {
    for (const r of rowQueue) {
      const line = solveLine(rows[r], rowOfGrid(grid, size, r));
      if (!line) return { grid, solved: false, contradiction: true };
      line.forEach((value, c) => {
        if (grid[r * size + c] !== value) {
          grid[r * size + c] = value;
          colQueue.add(c);
        }
      });
    }
    rowQueue.clear();
    for (const c of colQueue) {
      const line = solveLine(cols[c], colOfGrid(grid, size, c));
      if (!line) return { grid, solved: false, contradiction: true };
      line.forEach((value, r) => {
        if (grid[r * size + c] !== value) {
          grid[r * size + c] = value;
          rowQueue.add(r);
        }
      });
    }
    colQueue.clear();
  }
  return { grid, solved: grid.every((v) => v !== -1), contradiction: false };
}

/**
 * Picks cells to reveal at the start ("givens") until line logic alone can
 * finish the puzzle. Returns [] when the clues are enough on their own.
 */
export function givensForSolvable(
  solution: readonly boolean[],
  rng: Rng,
): number[] {
  const size = Math.sqrt(solution.length);
  const { rows, cols } = cluesFor(solution, size);
  const givens: number[] = [];
  const start: Known[] = Array(solution.length).fill(-1);
  for (;;) {
    const { grid, solved } = lineSolve(rows, cols, start);
    if (solved) return givens;
    // Reveal one still-unknown cell; prefer filled cells, which carry more
    // information for the neighbouring lines.
    const unknown = grid.flatMap((v, cell) => (v === -1 ? [cell] : []));
    const filled = unknown.filter((cell) => solution[cell]);
    const pool = filled.length ? filled : unknown;
    const cell = pool[Math.floor(rng() * pool.length)];
    givens.push(cell);
    start[cell] = solution[cell] ? 1 : 0;
    grid.forEach((v, i) => v !== -1 && (start[i] = v));
  }
}

export type NonogramPuzzle = { solution: boolean[]; givens: number[] };

/**
 * Random pattern that line logic can solve. Tries fresh patterns first, then
 * falls back to revealing a few cells so it is always fair.
 */
export function generateNonogram(size: number, seed: number): NonogramPuzzle {
  const rng = createRng(seed);
  let solution: boolean[] = [];
  for (let attempt = 0; attempt < 60; attempt++) {
    const density = 0.52 + rng() * 0.12;
    solution = Array.from({ length: size * size }, () => rng() < density);
    const { rows, cols } = cluesFor(solution, size);
    if (lineSolve(rows, cols).solved) return { solution, givens: [] };
  }
  return { solution, givens: givensForSolvable(solution, rng) };
}

/**
 * Turns picture brightness (0–255 per cell) into filled cells.
 * A plain brightness cut turns most photos into big blocks ("sky above,
 * sea below"), which makes dull puzzles. Subtracting part of the local
 * average keeps the overall shapes but adds edges and texture. Cutting at
 * the median fills about half the grid.
 */
export function thresholdPicture(luminance: readonly number[]): boolean[] {
  const size = Math.round(Math.sqrt(luminance.length));
  const radius = Math.max(1, Math.round(size / 5));
  const detail = luminance.map((value, i) => {
    const x = i % size;
    const y = Math.floor(i / size);
    let sum = 0;
    let count = 0;
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < size && yy < size) {
          sum += luminance[yy * size + xx];
          count++;
        }
      }
    return value - 0.6 * (sum / count);
  });
  const cut = [...detail].sort((a, b) => a - b)[Math.floor(detail.length / 2)];
  return detail.map((value) => value < cut);
}

/** A picture-based puzzle: the picture's pattern plus givens if needed. */
export function nonogramFromPicture(
  luminance: readonly number[],
  seed: number,
): NonogramPuzzle {
  const solution = thresholdPicture(luminance);
  return { solution, givens: givensForSolvable(solution, createRng(seed)) };
}

