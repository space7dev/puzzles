import { createRng, shuffled, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

/**
 * Lamplight: place lamps on the white squares of a grid with walls. A lamp
 * lights its own square and every square in line with it, up to a wall.
 * Every white square must be lit, no lamp may shine on another, and a wall
 * with a number has exactly that many lamps right beside it.
 */

/** A white square. */
export const WHITE = -1;
/** A wall with no number. */
export const WALL = -2;
/** Squares are WHITE, WALL, or a wall with a number from 0 to 4. */
export type Square = number;

export const LIGHT_LEVELS: Record<Difficulty, { size: number; walls: number }> = {
  easy: { size: 7, walls: 0.22 },
  medium: { size: 10, walls: 0.2 },
  hard: { size: 13, walls: 0.19 },
};

export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;
export const isWall = (square: Square) => square !== WHITE;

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

/**
 * For each white square, the white squares a lamp there would light: its own
 * row and column, up to the walls (itself included). Empty for walls.
 */
export function sightLines(board: readonly Square[], n: number): number[][] {
  return board.map((square, cell) => {
    if (isWall(square)) return [];
    const seen = [cell];
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      let [r, c] = [rowOf(cell, n) + dr, colOf(cell, n) + dc];
      while (r >= 0 && c >= 0 && r < n && c < n && !isWall(board[r * n + c])) {
        seen.push(r * n + c);
        r += dr;
        c += dc;
      }
    }
    return seen;
  });
}

/** Which squares are lit by these lamps. */
export function litBy(board: readonly Square[], n: number, lamps: Iterable<number>, sight = sightLines(board, n)) {
  const lit = Array<boolean>(board.length).fill(false);
  for (const lamp of lamps) for (const cell of sight[lamp]) lit[cell] = true;
  return lit;
}

/** True when `lamps` is a full answer: every white square lit, no lamp sees another, every number met. */
export function isFullSolution(board: readonly Square[], n: number, lamps: readonly number[]): boolean {
  const sight = sightLines(board, n);
  const on = new Set(lamps);
  if (on.size !== lamps.length) return false;
  for (const lamp of lamps) {
    if (!Number.isInteger(lamp) || lamp < 0 || lamp >= board.length || isWall(board[lamp])) return false;
    if (sight[lamp].some((cell) => cell !== lamp && on.has(cell))) return false;
  }
  const lit = litBy(board, n, lamps, sight);
  return board.every((square, cell) =>
    square === WHITE
      ? lit[cell]
      : square === WALL || neighbours(cell, n).filter((m) => on.has(m)).length === square,
  );
}

export type LightSolve = {
  solutions: number;
  complete: boolean;
  /** The answers found, as lamp squares in order. */
  found: number[][];
  /** True when deduction ran dry and the search had to try a lamp. */
  guessed: boolean;
};

const UNKNOWN = 0;
const LAMP = 1;
const DARK = 2;

/**
 * Counts answers, stopping at `limit`. Each white square is a lamp, dark, or
 * not yet known; the reasoning is what a person does:
 *
 * - a lamp darkens everything it shines on (no other lamp may go there);
 * - a number with all its lamps placed darkens the rest of its sides, and a
 *   number with exactly as many open sides as lamps still needed fills them;
 * - an unlit square with only one place left that could light it gets a
 *   lamp there.
 *
 * With `lookahead`, it also asks "what if there were a lamp here?" for each
 * open square and rules out any that would break a rule a few steps on.
 * Only when all that runs dry does the search try a lamp, which sets `guessed`.
 */
export function solveLight(
  board: readonly Square[],
  n: number,
  { limit = 2, lookahead = true, budget = 20_000 } = {},
): LightSolve {
  const sight = sightLines(board, n);
  const whites = board.flatMap((square, cell) => (square === WHITE ? [cell] : []));
  const clues = board.flatMap((square, cell) =>
    square >= 0 ? [{ need: square, sides: neighbours(cell, n).filter((m) => board[m] === WHITE) }] : [],
  );
  const found: number[][] = [];
  let solutions = 0;
  let steps = 0;
  let gaveUp = false;
  let guessed = false;

  /** Basic deductions until nothing changes. False on a contradiction. */
  function settle(st: Uint8Array): boolean {
    for (;;) {
      let changed = false;
      for (const cell of whites) {
        if (st[cell] !== LAMP) continue;
        for (const other of sight[cell]) {
          if (other === cell) continue;
          if (st[other] === LAMP) return false;
          if (st[other] === UNKNOWN) {
            st[other] = DARK;
            changed = true;
          }
        }
      }
      for (const { need, sides } of clues) {
        let lamps = 0;
        let open = 0;
        for (const m of sides) {
          if (st[m] === LAMP) lamps++;
          else if (st[m] === UNKNOWN) open++;
        }
        if (lamps > need || lamps + open < need) return false;
        if (open && (lamps === need || lamps + open === need)) {
          const value = lamps === need ? DARK : LAMP;
          for (const m of sides) if (st[m] === UNKNOWN) st[m] = value;
          changed = true;
        }
      }
      if (changed) continue;
      for (const cell of whites) {
        let lit = false;
        let place = -1;
        let places = 0;
        for (const m of sight[cell]) {
          if (st[m] === LAMP) {
            lit = true;
            break;
          }
          if (st[m] === UNKNOWN) {
            place = m;
            places++;
          }
        }
        if (lit) continue;
        if (places === 0) return false;
        if (places === 1) {
          st[place] = LAMP;
          changed = true;
          break;
        }
      }
      if (!changed) return true;
    }
  }

  /** Deductions, plus "what if" on each open square when allowed. */
  function deduce(st: Uint8Array): boolean {
    if (!settle(st)) return false;
    if (!lookahead) return true;
    for (let again = true; again; ) {
      again = false;
      for (const cell of whites) {
        if (st[cell] !== UNKNOWN) continue;
        for (const value of [LAMP, DARK]) {
          const trial = st.slice();
          trial[cell] = value;
          if (settle(trial)) continue;
          st[cell] = value === LAMP ? DARK : LAMP;
          if (!settle(st)) return false;
          again = true;
          break;
        }
      }
    }
    return true;
  }

  function search(st: Uint8Array) {
    if (solutions >= limit || gaveUp) return;
    if (++steps > budget) {
      gaveUp = true;
      return;
    }
    if (!deduce(st)) return;
    // An unlit square with the fewest places a lamp could light it from.
    let best = -1;
    let options: number[] = [];
    for (const cell of whites) {
      if (sight[cell].some((m) => st[m] === LAMP)) continue;
      const open = sight[cell].filter((m) => st[m] === UNKNOWN);
      if (best < 0 || open.length < options.length) {
        best = cell;
        options = open;
      }
    }
    if (best < 0) {
      // Everything is lit; any squares still open stay dark (numbers were checked by settle).
      const done = st.slice();
      for (const cell of whites) if (done[cell] === UNKNOWN) done[cell] = DARK;
      if (!settle(done)) return;
      solutions++;
      found.push(whites.filter((cell) => done[cell] === LAMP));
      return;
    }
    guessed = true;
    // Light it from each possible place in turn, ruling out the earlier ones.
    const trail = st.slice();
    for (const place of options) {
      const next = trail.slice();
      next[place] = LAMP;
      search(next);
      if (solutions >= limit || gaveUp) return;
      trail[place] = DARK;
    }
  }

  search(new Uint8Array(board.length));
  return { solutions, complete: !gaveUp, found, guessed };
}

/** Walls with a 180° turn symmetry, which most hand-made boards of this kind have. */
export function symmetricWalls(n: number, density: number, rng: Rng): Square[] {
  const board = Array<Square>(n * n).fill(WHITE);
  for (let cell = 0; cell < n * n; cell++) {
    const twin = n * n - 1 - cell;
    if (twin < cell) continue;
    if (rng() < density) board[cell] = board[twin] = WALL;
  }
  return board;
}

/** Lights the board: lamps go on random unlit squares until everything is lit. */
export function randomLamps(board: readonly Square[], n: number, rng: Rng): number[] {
  const sight = sightLines(board, n);
  const lit = Array<boolean>(board.length).fill(false);
  const lamps: number[] = [];
  for (const cell of shuffled(
    board.flatMap((square, cell) => (square === WHITE ? [cell] : [])),
    rng,
  )) {
    if (lit[cell]) continue;
    lamps.push(cell);
    for (const m of sight[cell]) lit[m] = true;
  }
  return lamps.sort((a, b) => a - b);
}

export type LightPuzzle = { size: number; board: Square[]; solution: number[] };

/**
 * A board with exactly one answer that comes out without guessing. Walls are
 * laid with a turn symmetry, the board is lit with random lamps, and every
 * wall gets its number. Then numbers are taken away, one at a time in random
 * order, as long as the board stays that way. Easy boards must come out by
 * the basic rules alone; harder ones may need "what if" thinking.
 */
export function generateLight(difficulty: Difficulty, seed: number): LightPuzzle {
  const { size: n, walls } = LIGHT_LEVELS[difficulty];
  const rng = createRng(seed);
  const lookahead = difficulty !== "easy";
  const fair = (board: Square[]) => {
    // The basic rules are quick; "what if" only adds to them, so it's needed only when they run dry.
    const basic = solveLight(board, n, { lookahead: false });
    if (basic.complete && basic.solutions === 1 && !basic.guessed) return true;
    if (!lookahead || basic.solutions > 1) return false;
    const result = solveLight(board, n, { lookahead });
    return result.complete && result.solutions === 1 && !result.guessed;
  };
  for (;;) {
    const board = symmetricWalls(n, walls, rng);
    // A white square walled in on every side would simply have to be a lamp.
    if (board.some((square, cell) => square === WHITE && neighbours(cell, n).every((m) => board[m] !== WHITE)))
      continue;
    const lamps = randomLamps(board, n, rng);
    const on = new Set(lamps);
    const numbered = board.map((square, cell) =>
      square === WALL ? neighbours(cell, n).filter((m) => on.has(m)).length : square,
    );
    if (!fair(numbered)) continue;
    for (const cell of shuffled(
      numbered.flatMap((square, cell) => (square >= 0 ? [cell] : [])),
      rng,
    )) {
      const kept = numbered[cell];
      numbered[cell] = WALL;
      if (!fair(numbered)) numbered[cell] = kept;
    }
    return { size: n, board: numbered, solution: lamps };
  }
}
