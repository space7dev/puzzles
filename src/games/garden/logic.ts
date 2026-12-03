import { createRng, shuffled, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

/**
 * Garden Plots: an n×n garden split into n beds. Plant exactly one flower in
 * every row, every column and every bed, and no two flowers may touch, not
 * even diagonally. Puzzles come from a seed and are only accepted when a
 * human-style solver can finish them, which also proves the answer is unique.
 */

export type GardenLevel = {
  size: number;
  /** Confinement up to this many units at once (see solveGarden). */
  depth: number;
  /** Allow "if a flower went here, some line or bed would be left empty". */
  lookahead: boolean;
  /** Only accept puzzles that need more than the basic steps. */
  needsAdvanced: boolean;
};

export const GARDEN_LEVELS: Record<Difficulty, GardenLevel> = {
  easy: { size: 6, depth: 1, lookahead: false, needsAdvanced: false },
  medium: { size: 7, depth: 2, lookahead: true, needsAdvanced: false },
  hard: { size: 8, depth: 3, lookahead: true, needsAdvanced: true },
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;

/** The up-to-8 cells around a cell. */
export function around(cell: number, n: number): number[] {
  const r = rowOf(cell, n);
  const c = colOf(cell, n);
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < n && cc >= 0 && cc < n) result.push(rr * n + cc);
    }
  return result;
}

/** Cells a flower here rules out: its row, column, bed and neighbours. */
export function blockedBy(cell: number, beds: number[], n: number): number[] {
  const out = new Set(around(cell, n));
  for (let i = 0; i < n; i++) {
    out.add(rowOf(cell, n) * n + i);
    out.add(i * n + colOf(cell, n));
  }
  beds.forEach((bed, other) => bed === beds[cell] && out.add(other));
  out.delete(cell);
  return [...out];
}

/** One flower per row and column, none touching: a column for each row. */
export function randomLayout(n: number, rng: Rng): number[] {
  const cols: number[] = [];
  const used = new Set<number>();
  const place = (row: number): boolean => {
    if (row === n) return true;
    for (const col of shuffled(range(n), rng)) {
      if (used.has(col) || (row > 0 && Math.abs(cols[row - 1] - col) <= 1)) continue;
      cols.push(col);
      used.add(col);
      if (place(row + 1)) return true;
      cols.pop();
      used.delete(col);
    }
    return false;
  };
  place(0);
  return cols.map((col, row) => row * n + col);
}

/** Grows n connected beds, one around each flower, until they fill the garden. */
export function growBeds(flowers: number[], n: number, rng: Rng): number[] {
  const beds = Array<number>(n * n).fill(-1);
  flowers.forEach((cell, bed) => (beds[cell] = bed));
  let left = n * n - n;
  while (left) {
    const bed = Math.floor(rng() * n);
    const frontier: number[] = [];
    for (let cell = 0; cell < n * n; cell++) {
      if (beds[cell] !== bed) continue;
      const r = rowOf(cell, n);
      const c = colOf(cell, n);
      for (const next of [r > 0 ? cell - n : -1, r < n - 1 ? cell + n : -1, c > 0 ? cell - 1 : -1, c < n - 1 ? cell + 1 : -1])
        if (next >= 0 && beds[next] < 0) frontier.push(next);
    }
    if (!frontier.length) continue;
    beds[frontier[Math.floor(rng() * frontier.length)]] = bed;
    left--;
  }
  return beds;
}

export type SolveResult = {
  solved: boolean;
  /** The flower's cell in each row. */
  flowers: number[];
  /** True if steps beyond the basic ones were needed. */
  usedAdvanced: boolean;
};

/**
 * Solves the way a person would, never guessing:
 * - a row, column or bed with one possible cell left gets its flower, which
 *   rules out its row, column, bed and the cells around it;
 * - confinement: if k beds can only use k rows (or columns), no other bed
 *   can use those rows; likewise rows or columns that can only use k beds,
 *   and rows confined to k columns. Basic solving uses k = 1 only;
 * - lookahead (if allowed): a cell is ruled out if a flower there would
 *   leave some row, column or bed with nowhere to go.
 * Every step is forced, so a finished garden is the only solution.
 */
export function solveGarden(beds: number[], n: number, level: Pick<GardenLevel, "depth" | "lookahead">): SolveResult {
  const cells = n * n;
  const units: number[][] = [
    ...range(n).map((r) => range(n).map((c) => r * n + c)),
    ...range(n).map((c) => range(n).map((r) => r * n + c)),
    ...range(n).map(() => [] as number[]),
  ];
  for (let cell = 0; cell < cells; cell++) units[2 * n + beds[cell]].push(cell);
  const unitOf = (kind: number, cell: number) =>
    kind === 0 ? rowOf(cell, n) : kind === 1 ? n + colOf(cell, n) : 2 * n + beds[cell];
  const blocked = range(cells).map((cell) => blockedBy(cell, beds, n));
  const open = new Uint8Array(cells).fill(1);
  const done = new Uint8Array(3 * n);
  const flowers: number[] = Array(n).fill(-1);
  let usedAdvanced = false;
  const fail = (): SolveResult => ({ solved: false, flowers: [], usedAdvanced });
  const choices = (unit: number) => units[unit].filter((cell) => open[cell]);

  const plant = (cell: number) => {
    flowers[rowOf(cell, n)] = cell;
    open[cell] = 0;
    for (const other of blocked[cell]) open[other] = 0;
    for (let kind = 0; kind < 3; kind++) done[unitOf(kind, cell)] = 1;
  };

  /** k units of one kind whose cells all fall in k units of another kind. */
  const confine = (k: number): boolean => {
    let changed = false;
    for (let from = 0; from < 3; from++) {
      const pending = range(n)
        .map((i) => from * n + i)
        .filter((unit) => !done[unit]);
      if (pending.length <= k) continue;
      const options = pending.map(choices);
      for (let to = 0; to < 3; to++) {
        if (from === to) continue;
        const pick: number[] = [];
        const visit = (start: number) => {
          if (pick.length === k) {
            const targets = new Set<number>();
            for (const i of pick) for (const cell of options[i]) targets.add(unitOf(to, cell));
            if (targets.size !== k) return;
            const inside = new Set(pick.map((i) => pending[i]));
            for (const target of targets)
              for (const cell of units[target])
                if (open[cell] && !inside.has(unitOf(from, cell))) {
                  open[cell] = 0;
                  changed = true;
                }
            return;
          }
          for (let i = start; i < pending.length; i++) {
            pick.push(i);
            visit(i + 1);
            pick.pop();
          }
        };
        visit(0);
        if (changed) return true;
      }
    }
    return changed;
  };

  const stamp = new Uint32Array(cells);
  let mark = 0;
  const lookahead = (): boolean => {
    for (let cell = 0; cell < cells; cell++) {
      if (!open[cell]) continue;
      mark++;
      stamp[cell] = mark;
      for (const other of blocked[cell]) stamp[other] = mark;
      for (let unit = 0; unit < units.length; unit++) {
        if (done[unit]) continue;
        let room = false;
        for (const other of units[unit])
          if (open[other] && stamp[other] !== mark) {
            room = true;
            break;
          }
        // A unit that holds this cell is fine: the flower would be its own.
        if (!room && !units[unit].includes(cell)) {
          open[cell] = 0;
          return true;
        }
      }
    }
    return false;
  };

  for (;;) {
    let placed = false;
    for (let unit = 0; unit < units.length; unit++) {
      if (done[unit]) continue;
      const left = choices(unit);
      if (!left.length) return fail();
      if (left.length === 1) {
        plant(left[0]);
        placed = true;
        break;
      }
    }
    if (placed) continue;
    if (confine(1)) continue;
    if (level.lookahead && lookahead()) {
      usedAdvanced = true;
      continue;
    }
    let deeper = false;
    for (let k = 2; k <= level.depth && !deeper; k++) deeper = confine(k);
    if (deeper) {
      usedAdvanced = true;
      continue;
    }
    break;
  }
  if (flowers.some((cell) => cell < 0) || !isValidGarden(flowers, beds, n)) return fail();
  return { solved: true, flowers, usedAdvanced };
}

/** One flower per row, column and bed, none touching. */
export function isValidGarden(flowers: number[], beds: number[], n: number): boolean {
  if (flowers.length !== n) return false;
  const rows = new Set(flowers.map((cell) => rowOf(cell, n)));
  const cols = new Set(flowers.map((cell) => colOf(cell, n)));
  const used = new Set(flowers.map((cell) => beds[cell]));
  if (rows.size !== n || cols.size !== n || used.size !== n) return false;
  return flowers.every((cell) => around(cell, n).every((other) => !flowers.includes(other)));
}

/**
 * Any valid garden other than `except` (flower cells by row), or null.
 * A plain search: rows top to bottom, tracking used columns and beds.
 */
export function otherSolution(beds: number[], n: number, except: number[]): number[] | null {
  const cols: number[] = [];
  let usedCols = 0;
  let usedBeds = 0;
  const go = (row: number): boolean => {
    if (row === n) return cols.some((col, r) => r * n + col !== except[r]);
    for (let col = 0; col < n; col++) {
      if (usedCols & (1 << col)) continue;
      if (row > 0 && Math.abs(cols[row - 1] - col) <= 1) continue;
      const bed = beds[row * n + col];
      if (usedBeds & (1 << bed)) continue;
      cols.push(col);
      usedCols |= 1 << col;
      usedBeds |= 1 << bed;
      if (go(row + 1)) return true;
      cols.pop();
      usedCols &= ~(1 << col);
      usedBeds &= ~(1 << bed);
    }
    return false;
  };
  return go(0) ? cols.map((col, row) => row * n + col) : null;
}

/** Whether a bed stays in one piece without `cell`. */
function connectedWithout(beds: number[], n: number, bed: number, cell: number): boolean {
  const members = beds.map((b, i) => (b === bed && i !== cell ? i : -1)).filter((i) => i >= 0);
  if (!members.length) return false;
  const seen = new Set([members[0]]);
  for (const current of seen) {
    const r = rowOf(current, n);
    const c = colOf(current, n);
    for (const next of [r > 0 ? current - n : -1, r < n - 1 ? current + n : -1, c > 0 ? current - 1 : -1, c < n - 1 ? current + 1 : -1])
      if (next >= 0 && next !== cell && beds[next] === bed) seen.add(next);
  }
  return seen.size === members.length;
}

/**
 * Reshapes beds until the flowers are the only solution: while another
 * solution exists, move one of its flower cells into a neighbouring bed that
 * already holds another of its flowers, so that solution breaks. Returns
 * false if it gets stuck.
 */
export function makeUnique(beds: number[], n: number, flowers: number[], rng: Rng): boolean {
  const ours = new Set(flowers);
  for (let step = 0; step < 6 * n * n; step++) {
    const other = otherSolution(beds, n, flowers);
    if (!other) return true;
    const otherBeds = new Set(other.map((cell) => beds[cell]));
    const moves: [number, number][] = [];
    const fallbackMoves: [number, number][] = [];
    for (const cell of other) {
      if (ours.has(cell)) continue;
      const r = rowOf(cell, n);
      const c = colOf(cell, n);
      for (const next of [r > 0 ? cell - n : -1, r < n - 1 ? cell + n : -1, c > 0 ? cell - 1 : -1, c < n - 1 ? cell + 1 : -1]) {
        if (next < 0 || beds[next] === beds[cell]) continue;
        if (!connectedWithout(beds, n, beds[cell], cell)) continue;
        (otherBeds.has(beds[next]) ? moves : fallbackMoves).push([cell, beds[next]]);
      }
    }
    const list = moves.length ? moves : fallbackMoves;
    if (!list.length) return false;
    const [cell, bed] = list[Math.floor(rng() * list.length)];
    beds[cell] = bed;
  }
  return false;
}

export type GeneratedGarden = { size: number; beds: number[]; solution: number[] };

/** A garden for the difficulty; the same seed always gives the same garden. */
export function generateGarden(difficulty: Difficulty, seed: number): GeneratedGarden {
  const level = GARDEN_LEVELS[difficulty];
  const n = level.size;
  const rng = createRng(seed);
  let fallback: GeneratedGarden | undefined;
  for (let attempt = 1; ; attempt++) {
    const flowers = randomLayout(n, rng);
    const beds = growBeds(flowers, n, rng);
    if (!makeUnique(beds, n, flowers, rng)) continue;
    const result = solveGarden(beds, n, level);
    if (!result.solved) continue;
    const garden = { size: n, beds, solution: flowers };
    if (!level.needsAdvanced || result.usedAdvanced) return garden;
    fallback ??= garden;
    if (attempt >= 40) return fallback;
  }
}
