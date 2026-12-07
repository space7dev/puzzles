import { createRng, shuffled, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

/**
 * Cross Sums: a crossword of numbers. Fill every white square with a digit
 * from 1 to 9 so that each run of white squares (across or down) adds up to
 * the clue at its start, with no digit used twice in a run.
 */

/** Board size (the top row and left column hold clues only) and the longest run. */
export const SUMS_LEVELS: Record<Difficulty, { size: number; longest: number; walls: number }> = {
  easy: { size: 6, longest: 4, walls: 0.25 },
  medium: { size: 8, longest: 5, walls: 0.3 },
  hard: { size: 9, longest: 5, walls: 0.32 },
};

export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;

/** A run of white squares, the clue square before it, and whether it runs across. */
export type Run = { clue: number; across: boolean; cells: number[] };

/** Every run of two or more white squares. */
export function runsOf(white: readonly boolean[], n: number): Run[] {
  const runs: Run[] = [];
  for (const across of [true, false]) {
    for (let line = 0; line < n; line++) {
      let start = -1;
      for (let k = 0; k <= n; k++) {
        const cell = across ? line * n + k : k * n + line;
        const open = k < n && white[cell];
        if (open && start < 0) start = k;
        if (!open && start >= 0) {
          const cells = Array.from({ length: k - start }, (_, i) =>
            across ? line * n + start + i : (start + i) * n + line,
          );
          runs.push({ clue: across ? cells[0] - 1 : cells[0] - n, across, cells });
          start = -1;
        }
      }
    }
  }
  return runs;
}

/** For each white square, its across run and its down run (indexes into runs). */
export function runsAt(runs: readonly Run[], total: number): [number, number][] {
  const out: [number, number][] = Array.from({ length: total }, () => [-1, -1]);
  runs.forEach(({ across, cells }, i) => cells.forEach((cell) => (out[cell][across ? 0 : 1] = i)));
  return out;
}

const bits = (mask: number) => {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & (1 << d)) out.push(d);
  return out;
};
const ALL = 0b1111111110;

/** Every set of `length` different digits adding up to `sum`, as bitmasks (bit d = digit d). */
const COMBOS: number[][][] = Array.from({ length: 10 }, () => Array.from({ length: 46 }, () => [] as number[]));
for (let mask = 2; mask <= ALL; mask += 2) {
  const digits = bits(mask);
  COMBOS[digits.length][digits.reduce((a, b) => a + b, 0)].push(mask);
}
/** The digit sets that make a sum in a run of a given length. */
export const combosFor = (length: number, sum: number) =>
  length >= 1 && length <= 9 && sum >= 0 && sum <= 45 ? COMBOS[length][sum].map(bits) : [];

export type SumsSolve = { solutions: number; complete: boolean; found: number[][]; guessed: boolean };

/**
 * The reasoning, shared by the solver and the generator. Each white square
 * keeps the digits it could still be (bit d = digit d). For every run, only
 * digit sets that make its sum and can actually be placed (each square
 * getting a digit it allows, none twice) survive, and each square keeps just
 * the digits that appear in some such placement. That is how a person uses
 * the combinations: "16 in two can only be 7 and 9", and so on. Returns a
 * function that narrows candidates until nothing changes, false on a
 * contradiction.
 */
function settler(white: readonly boolean[], sums: readonly number[], n: number) {
  const runs = runsOf(white, n);

  /** Narrows one run. False on a contradiction; sets `changed` in `flag`. */
  function revise(cand: Uint16Array, run: number, flag: { changed: boolean }): boolean {
    const { cells } = runs[run];
    const L = cells.length;
    const support = new Uint16Array(L);
    for (const combo of COMBOS[L][sums[run]] ?? []) {
      if (cells.some((cell) => !(cand[cell] & combo))) continue;
      // Every square allows every digit of the set: any order works.
      if (cells.every((cell) => (cand[cell] & combo) === combo)) {
        for (let k = 0; k < L; k++) support[k] |= combo;
        continue;
      }
      // Find every placement of this set's digits, one per square.
      const assign = (i: number, left: number, chosen: number[]) => {
        if (i === L) {
          chosen.forEach((d, k) => (support[k] |= 1 << d));
          return;
        }
        let options = cand[cells[i]] & left;
        while (options) {
          const low = options & -options;
          options ^= low;
          chosen.push(31 - Math.clz32(low));
          assign(i + 1, left ^ low, chosen);
          chosen.pop();
        }
      };
      assign(0, combo, []);
    }
    for (let k = 0; k < L; k++) {
      const next = cand[cells[k]] & support[k];
      if (!next) return false;
      if (next !== cand[cells[k]]) {
        cand[cells[k]] = next;
        flag.changed = true;
      }
    }
    return true;
  }

  const at = runsAt(runs, n * n);
  // Only runs with a square that just changed need another look. `start`
  // limits the first look to some runs (after one square changed, its two).
  return (cand: Uint16Array, start?: number[]): boolean => {
    const queue = start ? [...start] : runs.map((_, r) => r);
    const queued = runs.map((_, r) => queue.includes(r));
    while (queue.length) {
      const r = queue.shift()!;
      queued[r] = false;
      const before = runs[r].cells.map((cell) => cand[cell]);
      const flag = { changed: false };
      if (!revise(cand, r, flag)) return false;
      if (!flag.changed) continue;
      runs[r].cells.forEach((cell, k) => {
        if (cand[cell] === before[k]) return;
        for (const other of at[cell])
          if (other >= 0 && other !== r && !queued[other]) {
            queued[other] = true;
            queue.push(other);
          }
      });
    }
    return true;
  };
}

const startingCandidates = (white: readonly boolean[]) => Uint16Array.from(white, (open) => (open ? ALL : 0));

/**
 * What the combinations alone settle: each square's remaining digits (bit d
 * = digit d), or null if the clues contradict each other.
 */
export function deduceSums(white: readonly boolean[], sums: readonly number[], n: number): Uint16Array | null {
  const cand = startingCandidates(white);
  return settler(white, sums, n)(cand) ? cand : null;
}

/** True when a square has just one digit left. */
export const isSettled = (mask: number) => mask !== 0 && (mask & (mask - 1)) === 0;

/**
 * Counts answers, stopping at `limit`: the combinations first (see
 * `settler`), and when they run dry, the search tries a digit and sets
 * `guessed`.
 */
export function solveSums(
  white: readonly boolean[],
  sums: readonly number[],
  n: number,
  { limit = 2, budget = 20_000 } = {},
): SumsSolve {
  const settle = settler(white, sums, n);
  const at = runsAt(runsOf(white, n), n * n);
  const found: number[][] = [];
  let solutions = 0;
  let steps = 0;
  let gaveUp = false;
  let guessed = false;

  function search(cand: Uint16Array, changed?: number) {
    if (solutions >= limit || gaveUp) return;
    if (++steps > budget) {
      gaveUp = true;
      return;
    }
    if (!settle(cand, changed === undefined ? undefined : at[changed])) return;
    let pick = -1;
    let fewest = 10;
    for (let cell = 0; cell < n * n; cell++) {
      if (!white[cell]) continue;
      const count = bits(cand[cell]).length;
      if (count > 1 && count < fewest) {
        fewest = count;
        pick = cell;
      }
    }
    if (pick < 0) {
      solutions++;
      found.push(Array.from(cand, (mask, cell) => (white[cell] ? 31 - Math.clz32(mask) : 0)));
      return;
    }
    guessed = true;
    for (const digit of bits(cand[pick])) {
      const next = cand.slice();
      next[pick] = 1 << digit;
      search(next, pick);
      if (solutions >= limit || gaveUp) return;
    }
  }

  search(startingCandidates(white));
  return { solutions, complete: !gaveUp, found, guessed };
}

/** Sum clues for each run of a filled board, in runsOf order. */
export const sumsOf = (runs: readonly Run[], digits: readonly number[]) =>
  runs.map(({ cells }) => cells.reduce((sum, cell) => sum + digits[cell], 0));

/** True when `digits` fills every white square so every run makes its sum without repeats. */
export function isFullSolution(white: readonly boolean[], sums: readonly number[], n: number, digits: readonly number[]) {
  const runs = runsOf(white, n);
  if (sums.length !== runs.length || digits.length !== n * n) return false;
  if (!digits.every((d, cell) => (white[cell] ? Number.isInteger(d) && d >= 1 && d <= 9 : d === 0))) return false;
  return runs.every(({ cells }, i) => {
    const used = cells.map((cell) => digits[cell]);
    return new Set(used).size === used.length && used.reduce((a, b) => a + b, 0) === sums[i];
  });
}

/** True when every white square is in an across run and a down run of two or more, and all are joined up. */
function isValidLayout(white: readonly boolean[], n: number): boolean {
  const cells: number[] = [];
  for (let cell = 0; cell < n * n; cell++) {
    if (!white[cell]) continue;
    const [r, c] = [rowOf(cell, n), colOf(cell, n)];
    const across = (c > 0 && white[cell - 1]) || (c < n - 1 && white[cell + 1]);
    const down = (r > 0 && white[cell - n]) || (r < n - 1 && white[cell + n]);
    if (!across || !down) return false;
    cells.push(cell);
  }
  if (!cells.length) return false;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const cell = stack.pop()!;
    const [r, c] = [rowOf(cell, n), colOf(cell, n)];
    for (const next of [r > 0 ? cell - n : -1, r < n - 1 ? cell + n : -1, c > 0 ? cell - 1 : -1, c < n - 1 ? cell + 1 : -1])
      if (next >= 0 && white[next] && !seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
  }
  return seen.size === cells.length;
}

/**
 * A pattern of white squares: everything inside the clue row and column,
 * then walls added one at a time (with their half-turn twin) wherever the
 * board stays valid: no run of one, everything joined up. Long runs are
 * broken first, then walls go anywhere until there are about `walls` of
 * them. Returns null if a long run can't be broken.
 */
export function layoutSums(n: number, longest: number, walls: number, rng: Rng): boolean[] | null {
  const white = Array.from({ length: n * n }, (_, cell) => rowOf(cell, n) > 0 && colOf(cell, n) > 0);
  const twin = (cell: number) => (n - rowOf(cell, n)) * n + (n - colOf(cell, n));
  const target = Math.round(walls * (n - 1) * (n - 1));
  let placed = 0;
  for (let tries = 0; tries < 600; tries++) {
    const long = runsOf(white, n).filter((run) => run.cells.length > longest);
    if (!long.length && placed >= target) break;
    const pool = long.length
      ? long[Math.floor(rng() * long.length)].cells
      : white.flatMap((open, cell) => (open ? [cell] : []));
    const cell = pool[Math.floor(rng() * pool.length)];
    const pair = [cell, twin(cell)];
    for (const c of pair) white[c] = false;
    if (isValidLayout(white, n)) placed += cell === pair[1] ? 1 : 2;
    else for (const c of pair) white[c] = true;
  }
  return runsOf(white, n).every((run) => run.cells.length <= longest) ? white : null;
}

/**
 * Digit sets that make a telling clue: their sum can be made from at most
 * `most` sets of that size (16 in two is only 7 + 9; 20 in three has eight
 * ways). Indexed by run length.
 */
function tellingSets(most: number): number[][] {
  return COMBOS.map((bySum) => bySum.flatMap((sets) => (sets.length <= most ? sets : [])));
}

/**
 * Fills the white squares with digits, no repeats within any run, choosing
 * only digit sets whose sums are telling (see `tellingSets`), so the clues
 * give a lot away. Tries digits in random order; null if it gets stuck.
 */
export function fillSums(white: readonly boolean[], n: number, rng: Rng, most = 2): number[] | null {
  const runs = runsOf(white, n);
  const at = runsAt(runs, n * n);
  const telling = tellingSets(most);
  const digits = Array<number>(n * n).fill(0);
  const used = runs.map(() => 0);
  /** Can a run holding `mask` so far still end up as a telling set? */
  const open = (run: number, mask: number) => telling[runs[run].cells.length].some((set) => (set & mask) === mask);
  const cells = white.flatMap((isOpen, cell) => (isOpen ? [cell] : []));
  let steps = 0;
  const place = (i: number): boolean => {
    if (i === cells.length) return true;
    if (++steps > 20_000) return false;
    const cell = cells[i];
    const [a, d] = at[cell];
    for (const digit of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)) {
      const bit = 1 << digit;
      if (used[a] & bit || used[d] & bit || !open(a, used[a] | bit) || !open(d, used[d] | bit)) continue;
      used[a] |= bit;
      used[d] |= bit;
      digits[cell] = digit;
      if (place(i + 1)) return true;
      used[a] ^= bit;
      used[d] ^= bit;
      digits[cell] = 0;
    }
    return false;
  };
  return place(0) ? digits : null;
}

export type SumsPuzzle = { size: number; white: boolean[]; sums: number[]; solution: number[] };

/**
 * A board with exactly one answer that comes out by working with the digit
 * combinations, without guessing. A filled board is checked with the solver;
 * while it has a second answer, a digit where the two answers differ is
 * changed, and while it needs a guess, a digit the combinations couldn't
 * settle is changed (runs stay free of repeats). After a while a fresh
 * layout is tried.
 */
export function generateSums(difficulty: Difficulty, seed: number): SumsPuzzle {
  const { size: n, longest, walls } = SUMS_LEVELS[difficulty];
  const rng = createRng(seed);
  for (;;) {
    const white = layoutSums(n, longest, walls, rng);
    if (!white) continue;
    const digits = fillSums(white, n, rng, 9);
    if (!digits) continue;
    const runs = runsOf(white, n);
    const at = runsAt(runs, n * n);
    const cells = white.flatMap((open, cell) => (open ? [cell] : []));
    for (let repair = 0; repair < 80; repair++) {
      const sums = sumsOf(runs, digits);
      const result = solveSums(white, sums, n, { budget: 3000 });
      if (!result.complete) break;
      if (result.solutions === 1 && !result.guessed) return { size: n, white, sums, solution: digits };
      const [first, second] = result.found;
      const cand = second ? null : deduceSums(white, sums, n)!;
      const pool = second
        ? cells.filter((cell) => first[cell] !== second[cell])
        : cells.filter((cell) => !isSettled(cand![cell]));
      const cell = pool[Math.floor(rng() * pool.length)];
      const [a, d] = at[cell];
      const taken = new Set([...runs[a].cells, ...runs[d].cells].filter((c) => c !== cell).map((c) => digits[c]));
      const free = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => digit !== digits[cell] && !taken.has(digit));
      if (!free.length) break;
      digits[cell] = free[Math.floor(rng() * free.length)];
    }
  }
}
