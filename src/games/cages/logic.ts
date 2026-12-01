import { createRng, shuffled, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";
import type { Cage, CageOp } from "../../types/cages";

/**
 * Math Cages: fill an n×n grid with 1..n so every row and column holds each
 * number once, and the numbers in each outlined cage make its target with
 * its operation. Puzzles are generated from a seed and accepted only if a
 * human-style solver can finish them, which also proves the answer is unique.
 */

export type CagesLevel = {
  size: number;
  ops: readonly CageOp[];
  /** Relative chance of a cage having 1, 2, 3... cells. */
  weights: readonly number[];
  /** Whether the line techniques (below) may be needed. */
  advanced: boolean;
  /** Only accept puzzles that actually need them. */
  needsAdvanced: boolean;
};

export const CAGES_LEVELS: Record<Difficulty, CagesLevel> = {
  easy: { size: 4, ops: ["+", "-", "×"], weights: [0.08, 0.5, 0.42], advanced: false, needsAdvanced: false },
  medium: {
    size: 5,
    ops: ["+", "-", "×", "÷"],
    weights: [0.04, 0.42, 0.36, 0.18],
    advanced: true,
    needsAdvanced: false,
  },
  hard: {
    size: 6,
    ops: ["+", "-", "×", "÷"],
    weights: [0.02, 0.3, 0.38, 0.3],
    advanced: true,
    needsAdvanced: true,
  },
};

const range = (n: number, from = 0) => Array.from({ length: n }, (_, i) => i + from);
const rowOf = (cell: number, n: number) => Math.floor(cell / n);
const colOf = (cell: number, n: number) => cell % n;

export function neighbors(cell: number, n: number): number[] {
  const r = rowOf(cell, n);
  const c = colOf(cell, n);
  return [
    ...(r > 0 ? [cell - n] : []),
    ...(r < n - 1 ? [cell + n] : []),
    ...(c > 0 ? [cell - 1] : []),
    ...(c < n - 1 ? [cell + 1] : []),
  ];
}

/** Every row, then every column, as lists of cells. */
export function linesOf(n: number): number[][] {
  return [
    ...range(n).map((r) => range(n).map((c) => r * n + c)),
    ...range(n).map((c) => range(n).map((r) => r * n + c)),
  ];
}

/** A random Latin square: shuffled rows, columns and symbols of a cyclic one. */
export function latinSquare(n: number, rng: Rng): number[] {
  const rows = shuffled(range(n), rng);
  const cols = shuffled(range(n), rng);
  const symbols = shuffled(range(n, 1), rng);
  return range(n * n).map((cell) => symbols[(rows[rowOf(cell, n)] + cols[colOf(cell, n)]) % n]);
}

/** Whether `values` (one per cage cell) make the cage's target. */
export function meetsTarget(op: CageOp, target: number, values: number[]): boolean {
  switch (op) {
    case "=":
      return values[0] === target;
    case "+":
      return values.reduce((a, b) => a + b, 0) === target;
    case "×":
      return values.reduce((a, b) => a * b, 1) === target;
    case "-":
      return Math.abs(values[0] - values[1]) === target;
    case "÷": {
      const [hi, lo] = values[0] > values[1] ? values : [values[1], values[0]];
      return hi % lo === 0 && hi / lo === target;
    }
  }
}

export const cageLabel = (cage: Cage) =>
  cage.op === "=" ? String(cage.target) : `${cage.target}${cage.op === "-" ? "−" : cage.op}`;

/** Splits the grid into connected cages of random sizes. */
export function partition(n: number, weights: readonly number[], rng: Rng): number[][] {
  const owner = Array<number>(n * n).fill(-1);
  const cages: number[][] = [];
  const total = weights.reduce((a, b) => a + b, 0);
  const pickSize = () => {
    let roll = rng() * total;
    for (let i = 0; i < weights.length; i++) if ((roll -= weights[i]) < 0) return i + 1;
    return weights.length;
  };
  for (const start of shuffled(range(n * n), rng)) {
    if (owner[start] >= 0) continue;
    const id = cages.length;
    const cage = [start];
    owner[start] = id;
    for (const size = pickSize(); cage.length < size; ) {
      const frontier = [...new Set(cage.flatMap((cell) => neighbors(cell, n)))].filter((cell) => owner[cell] < 0);
      if (!frontier.length) break;
      const next = frontier[Math.floor(rng() * frontier.length)];
      owner[next] = id;
      cage.push(next);
    }
    cages.push(cage);
  }
  // Too many one-cell cages make a dull puzzle: join extras to a neighbour.
  const allowed = Math.max(1, Math.floor(n / 3));
  const largest = weights.length + 1;
  let singles = cages.filter((cage) => cage.length === 1).length;
  for (const cage of cages) {
    if (singles <= allowed || cage.length !== 1) continue;
    const options = neighbors(cage[0], n)
      .map((cell) => cages[owner[cell]])
      .filter((other) => other !== cage && other.length > 1 && other.length < largest)
      .sort((a, b) => a.length - b.length);
    if (!options.length) continue;
    options[0].push(cage[0]);
    owner[cage[0]] = cages.indexOf(options[0]);
    cage.pop();
    singles--;
  }
  return cages.filter((cage) => cage.length).map((cage) => cage.sort((a, b) => a - b));
}

/** Gives each cage an operation and the target its solution values make. */
export function assignOps(
  groups: number[][],
  solution: number[],
  ops: readonly CageOp[],
  n: number,
  rng: Rng,
): Cage[] {
  return groups.map((cells) => {
    const values = cells.map((cell) => solution[cell]);
    if (cells.length === 1) return { cells, op: "=", target: values[0] };
    if (cells.length === 2) {
      const [hi, lo] = values[0] > values[1] ? values : [values[1], values[0]];
      const choices: CageOp[] = [];
      if (ops.includes("÷") && hi % lo === 0) choices.push("÷", "÷", "÷");
      if (ops.includes("-")) choices.push("-", "-");
      choices.push("+");
      if (ops.includes("×")) choices.push("×");
      const op = choices[Math.floor(rng() * choices.length)];
      const target = op === "÷" ? hi / lo : op === "-" ? hi - lo : op === "×" ? hi * lo : hi + lo;
      return { cells, op, target };
    }
    const product = values.reduce((a, b) => a * b, 1);
    const multiply = ops.includes("×") && product <= (n <= 4 ? 96 : 720) && rng() < 0.4;
    return multiply
      ? { cells, op: "×", target: product }
      : { cells, op: "+", target: values.reduce((a, b) => a + b, 0) };
  });
}

/** Every way to fill a cage that makes its target, keeping rows and columns distinct. */
export function cageTuples(cage: Cage, n: number): number[][] {
  const { cells, op, target } = cage;
  const result: number[][] = [];
  const values: number[] = [];
  const clash = (i: number, v: number) =>
    cells.slice(0, i).some(
      (other, j) =>
        values[j] === v &&
        (rowOf(other, n) === rowOf(cells[i], n) || colOf(other, n) === colOf(cells[i], n)),
    );
  const fill = (i: number, sum: number, product: number) => {
    if (i === cells.length) {
      if (meetsTarget(op, target, values)) result.push([...values]);
      return;
    }
    for (let v = 1; v <= n; v++) {
      if (op === "+" && sum + v > target) break;
      if (op === "×" && target % (product * v) !== 0) continue;
      if (clash(i, v)) continue;
      values[i] = v;
      fill(i + 1, sum + v, product * v);
    }
  };
  fill(0, 0, 1);
  return result;
}

const bit = (v: number) => 1 << v;
const count = (mask: number) => {
  let c = 0;
  for (let m = mask; m; m &= m - 1) c++;
  return c;
};
const only = (mask: number) => Math.log2(mask);

export type SolveResult = {
  solved: boolean;
  grid: number[];
  /** True if the line techniques were needed. */
  usedAdvanced: boolean;
};

/**
 * Solves by logic a person can follow, never guessing:
 * - each cage keeps only the fillings that fit the current candidates;
 * - a cell with one candidate removes it from its row and column;
 * - a number with one place left in a row or column goes there;
 * and, if `advanced`:
 * - if every filling of a cage puts a number in one row (or column), that
 *   number can't go anywhere else in that row (or column);
 * - two cells in a line with the same two candidates (a pair) rule those
 *   numbers out for the rest of the line.
 * Every step is forced, so a finished grid is the only solution.
 */
export function solveCages(n: number, cages: Cage[], advanced: boolean): SolveResult {
  const cells = n * n;
  const all = (bit(n + 1) - 1) & ~1;
  const candidates = Array<number>(cells).fill(all);
  const tuples = cages.map((cage) => cageTuples(cage, n));
  const lines = linesOf(n);
  const peers = range(cells).map((cell) =>
    range(cells).filter((o) => o !== cell && (rowOf(o, n) === rowOf(cell, n) || colOf(o, n) === colOf(cell, n))),
  );
  let usedAdvanced = false;
  const fail = (): SolveResult => ({ solved: false, grid: [], usedAdvanced });

  const restrictCages = (): boolean | null => {
    let changed = false;
    for (const [i, cage] of cages.entries()) {
      tuples[i] = tuples[i].filter((t) => t.every((v, j) => candidates[cage.cells[j]] & bit(v)));
      if (!tuples[i].length) return null;
      for (const [j, cell] of cage.cells.entries()) {
        let union = 0;
        for (const t of tuples[i]) union |= bit(t[j]);
        if ((candidates[cell] & union) !== candidates[cell]) {
          candidates[cell] &= union;
          changed = true;
        }
      }
    }
    return changed;
  };
  const nakedSingles = (): boolean | null => {
    let changed = false;
    for (let cell = 0; cell < cells; cell++) {
      if (count(candidates[cell]) !== 1) continue;
      for (const peer of peers[cell])
        if (candidates[peer] & candidates[cell]) {
          candidates[peer] &= ~candidates[cell];
          if (!candidates[peer]) return null;
          changed = true;
        }
    }
    return changed;
  };
  const hiddenSingles = (): boolean | null => {
    let changed = false;
    for (const line of lines)
      for (let v = 1; v <= n; v++) {
        const spots = line.filter((cell) => candidates[cell] & bit(v));
        if (!spots.length) return null;
        if (spots.length === 1 && candidates[spots[0]] !== bit(v)) {
          candidates[spots[0]] = bit(v);
          changed = true;
        }
      }
    return changed;
  };
  const cageLines = (): boolean => {
    let changed = false;
    for (const [i, cage] of cages.entries()) {
      for (const line of lines) {
        const inside = cage.cells.map((cell, j) => (line.includes(cell) ? j : -1)).filter((j) => j >= 0);
        if (!inside.length || inside.length === cage.cells.length && cage.cells.length === line.length) continue;
        for (let v = 1; v <= n; v++) {
          if (!tuples[i].every((t) => inside.some((j) => t[j] === v))) continue;
          for (const cell of line)
            if (!cage.cells.includes(cell) && candidates[cell] & bit(v)) {
              candidates[cell] &= ~bit(v);
              changed = true;
            }
        }
      }
    }
    return changed;
  };
  const nakedPairs = (): boolean => {
    let changed = false;
    for (const line of lines)
      for (const a of line) {
        if (count(candidates[a]) !== 2) continue;
        const partner = line.find((b) => b !== a && candidates[b] === candidates[a]);
        if (partner === undefined) continue;
        for (const cell of line)
          if (cell !== a && cell !== partner && candidates[cell] & candidates[a]) {
            candidates[cell] &= ~candidates[a];
            changed = true;
          }
      }
    return changed;
  };

  for (;;) {
    let step: boolean | null = restrictCages();
    if (step === null) return fail();
    if (step) continue;
    step = nakedSingles();
    if (step === null) return fail();
    if (step) continue;
    step = hiddenSingles();
    if (step === null) return fail();
    if (step) continue;
    if (advanced && (cageLines() || nakedPairs())) {
      usedAdvanced = true;
      if (candidates.some((c) => !c)) return fail();
      continue;
    }
    break;
  }
  if (!candidates.every((c) => count(c) === 1)) return fail();
  return { solved: true, grid: candidates.map(only), usedAdvanced };
}

export type GeneratedCages = { size: number; cages: Cage[]; solution: number[] };

/** A puzzle for the difficulty; the same seed always gives the same puzzle. */
export function generateCages(difficulty: Difficulty, seed: number): GeneratedCages {
  const level = CAGES_LEVELS[difficulty];
  const n = level.size;
  const rng = createRng(seed);
  let solution = latinSquare(n, rng);
  let fallback: GeneratedCages | undefined;
  for (let attempt = 1; ; attempt++) {
    const cages = assignOps(partition(n, level.weights, rng), solution, level.ops, n, rng);
    const result = solveCages(n, cages, level.advanced);
    if (result.solved) {
      const puzzle = { size: n, cages, solution };
      if (!level.needsAdvanced || result.usedAdvanced) return puzzle;
      fallback ??= puzzle;
    }
    // A hard puzzle that needs no line techniques is still a fine puzzle.
    if (fallback && attempt >= 300) return fallback;
    if (attempt % 40 === 0) solution = latinSquare(n, rng);
  }
}
