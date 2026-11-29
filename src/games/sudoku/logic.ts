import { createRng, shuffled, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

/** 81 cells, row-major. 0 means empty, 1–9 are digits. */
export type Grid = number[];

export const CELLS = 81;
const ALL = 0b1111111110; // bits 1..9

export const rowOf = (cell: number) => Math.floor(cell / 9);
export const colOf = (cell: number) => cell % 9;
export const boxOf = (cell: number) =>
  Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** 27 units: rows 0–8, columns 9–17, boxes 18–26. */
export const UNITS: number[][] = [
  ...range(9).map((r) => range(9).map((c) => r * 9 + c)),
  ...range(9).map((c) => range(9).map((r) => r * 9 + c)),
  ...range(9).map((b) =>
    range(9).map(
      (i) =>
        (Math.floor(b / 3) * 3 + Math.floor(i / 3)) * 9 +
        (b % 3) * 3 +
        (i % 3),
    ),
  ),
];
const UNITS_OF: number[][] = range(CELLS).map((cell) => [
  rowOf(cell),
  9 + colOf(cell),
  18 + boxOf(cell),
]);
/** The 20 cells that share a row, column or box with each cell. */
export const PEERS: number[][] = range(CELLS).map((cell) => [
  ...new Set(
    UNITS_OF[cell].flatMap((unit) => UNITS[unit]).filter((c) => c !== cell),
  ),
]);

const bitCount = (mask: number) => {
  let count = 0;
  for (let m = mask; m; m &= m - 1) count++;
  return count;
};
const digitsOf = (mask: number) => range(10).filter((d) => mask & (1 << d));

export function candidatesFor(grid: Grid, cell: number): number {
  let used = 0;
  for (const peer of PEERS[cell]) used |= 1 << grid[peer];
  return ALL & ~used;
}

/** Cells whose digit repeats elsewhere in a row, column or box. */
export function conflicts(grid: Grid): Set<number> {
  const result = new Set<number>();
  for (let cell = 0; cell < CELLS; cell++)
    if (grid[cell] && PEERS[cell].some((peer) => grid[peer] === grid[cell]))
      result.add(cell);
  return result;
}

/** True when no digit repeats in a row, column or box. */
export const isConsistent = (grid: Grid) => conflicts(grid).size === 0;

export const isComplete = (grid: Grid, solution: Grid) =>
  grid.every((value, cell) => value === solution[cell]);

/**
 * Backtracking search, always branching on the cell with the fewest
 * candidates. Stops after `limit` solutions; returns the count and the
 * first solution found. `rng` randomizes digit choice (used to generate).
 */
export function solve(
  puzzle: Grid,
  limit = 2,
  rng?: Rng,
): { count: number; solution?: Grid } {
  if (!isConsistent(puzzle)) return { count: 0 };
  const grid = [...puzzle];
  const cand: number[] = Array(CELLS).fill(0);
  let count = 0;
  let first: Grid | undefined;
  const search = (): boolean => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let cell = 0; cell < CELLS; cell++) {
      if (grid[cell]) continue;
      const mask = (cand[cell] = candidatesFor(grid, cell));
      const n = bitCount(mask);
      if (n === 0) return false;
      if (n < bestCount) {
        best = cell;
        bestMask = mask;
        bestCount = n;
      }
    }
    // Prune when some unit has no room left for a digit it still needs.
    if (best !== -1)
      for (const unit of UNITS) {
        let covered = 0;
        for (const cell of unit)
          covered |= grid[cell] ? 1 << grid[cell] : cand[cell];
        if (covered !== ALL) return false;
      }
    if (best === -1) {
      count++;
      first ??= [...grid];
      return count >= limit;
    }
    const digits = digitsOf(bestMask);
    for (const digit of rng ? shuffled(digits, rng) : digits) {
      grid[best] = digit;
      if (search()) return true;
    }
    grid[best] = 0;
    return false;
  };
  search();
  return { count, solution: first };
}

export const countSolutions = (puzzle: Grid, limit = 2) =>
  solve(puzzle, limit).count;


/**
 * Solves the way a person would, without guessing.
 * Level 1: naked and hidden singles.
 * Level 2: also locked candidates (pointing/claiming) and naked pairs.
 * Returns true if the puzzle is completely solved by those techniques,
 * which also proves the solution is unique.
 */
export function solvesWithLogic(puzzle: Grid, level: 1 | 2): boolean {
  const grid = [...puzzle];
  const cand = grid.map((value, cell) =>
    value ? 0 : candidatesFor(grid, cell),
  );
  let remaining = grid.filter((value) => !value).length;

  const place = (cell: number, digit: number) => {
    grid[cell] = digit;
    cand[cell] = 0;
    remaining--;
    const bit = ~(1 << digit);
    for (const peer of PEERS[cell]) cand[peer] &= bit;
  };

  const singles = (): boolean | "stuck" => {
    let progress = false;
    for (let cell = 0; cell < CELLS; cell++) {
      if (grid[cell]) continue;
      if (!cand[cell]) return "stuck"; // contradiction
      if (bitCount(cand[cell]) === 1) {
        place(cell, Math.log2(cand[cell]));
        progress = true;
      }
    }
    for (const unit of UNITS)
      for (let digit = 1; digit <= 9; digit++) {
        const bit = 1 << digit;
        let spot = -1;
        let seen = 0;
        for (const cell of unit) {
          if (grid[cell] === digit) {
            seen = 2;
            break;
          }
          if (cand[cell] & bit) {
            spot = cell;
            seen++;
          }
        }
        if (seen === 1 && !grid[spot]) {
          place(spot, digit);
          progress = true;
        }
      }
    return progress;
  };

  const eliminate = (cells: number[], mask: number) => {
    let changed = false;
    for (const cell of cells)
      if (cand[cell] & mask) {
        cand[cell] &= ~mask;
        changed = true;
      }
    return changed;
  };

  const advanced = (): boolean => {
    let changed = false;
    // Locked candidates: a digit confined to the intersection of two units
    // can be removed from the rest of the other unit.
    for (let a = 0; a < 27; a++)
      for (let digit = 1; digit <= 9; digit++) {
        const bit = 1 << digit;
        const spots = UNITS[a].filter((cell) => cand[cell] & bit);
        if (spots.length < 2) continue;
        for (const b of UNITS_OF[spots[0]]) {
          if (b === a || !spots.every((cell) => UNITS_OF[cell].includes(b)))
            continue;
          const others = UNITS[b].filter((cell) => !spots.includes(cell));
          if (eliminate(others, bit)) changed = true;
        }
      }
    // Naked pairs: two cells in a unit with the same two candidates.
    for (const unit of UNITS)
      for (let i = 0; i < 9; i++) {
        const mask = cand[unit[i]];
        if (bitCount(mask) !== 2) continue;
        for (let j = i + 1; j < 9; j++)
          if (cand[unit[j]] === mask) {
            const others = unit.filter((_, k) => k !== i && k !== j);
            if (eliminate(others, mask)) changed = true;
          }
      }
    return changed;
  };

  while (remaining > 0) {
    const result = singles();
    if (result === "stuck") return false;
    if (result) continue;
    if (level < 2 || !advanced()) return false;
  }
  return true;
}

export type SudokuPuzzle = { puzzle: Grid; solution: Grid };

const settings: Record<
  Difficulty,
  { minClues: number; level: 1 | 2; needsAdvanced: boolean }
> = {
  easy: { minClues: 36, level: 1, needsAdvanced: false },
  medium: { minClues: 0, level: 1, needsAdvanced: false },
  hard: { minClues: 0, level: 2, needsAdvanced: true },
};

/**
 * Generates a puzzle with exactly one solution that can be solved without
 * guessing. Clues are removed in symmetric pairs; a removal is kept only if
 * the puzzle remains solvable with the difficulty's techniques.
 * Hard puzzles additionally must *need* the level-2 techniques.
 */
export function generateSudoku(
  difficulty: Difficulty,
  seed: number,
): SudokuPuzzle {
  const rng = createRng(seed);
  const { minClues, level, needsAdvanced } = settings[difficulty];
  let fallback: SudokuPuzzle | undefined;
  for (let attempt = 0; attempt < 150; attempt++) {
    const solution = solve(Array(CELLS).fill(0), 1, rng).solution!;
    const puzzle = [...solution];
    let clues = CELLS;
    for (const cell of shuffled(range(41), rng)) {
      const pair = cell === 40 ? [40] : [cell, CELLS - 1 - cell];
      if (clues - pair.length < minClues) continue;
      for (const c of pair) puzzle[c] = 0;
      if (solvesWithLogic(puzzle, level)) clues -= pair.length;
      else for (const c of pair) puzzle[c] = solution[c];
    }
    const result = { puzzle, solution };
    if (!needsAdvanced || !solvesWithLogic(puzzle, 1)) return result;
    fallback ??= result;
  }
  return fallback!;
}

export function rateSudoku(puzzle: Grid): "singles" | "advanced" | "beyond" {
  if (solvesWithLogic(puzzle, 1)) return "singles";
  if (solvesWithLogic(puzzle, 2)) return "advanced";
  return "beyond";
}
