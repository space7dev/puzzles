import { colOf, combosFor, generateSums, rowOf, runsAt, runsOf, type Run } from "./logic";
import type { Difficulty } from "../../types/session";
import type { SumsGameState } from "../../types/sums";

/** Pure state transitions for Cross Sums; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

export function newSums(difficulty: Difficulty, seed: number): SumsGameState {
  const { size, white, sums, solution } = generateSums(difficulty, seed);
  return {
    difficulty,
    size,
    seed,
    white,
    sums,
    solution,
    entries: white.map(() => 0),
    notes: white.map(() => 0),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

/** The runs and, for each square, its across and down run. */
export function shapeOf(game: SumsGameState) {
  const runs = runsOf(game.white, game.size);
  return { runs, at: runsAt(runs, game.size * game.size) };
}

const editable = (game: SumsGameState, cell: number) => game.status === "playing" && game.white[cell] === true;

const isSolved = (game: SumsGameState, entries: number[]) =>
  game.white.every((open, cell) => !open || entries[cell] === game.solution[cell]);

/** Records an undoable change and checks for completion. */
function commit(game: SumsGameState, entries: number[], notes: number[], extra: Partial<SumsGameState> = {}): SumsGameState {
  return {
    ...game,
    ...extra,
    entries,
    notes,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), { entries: game.entries, notes: game.notes }],
    status: isSolved(game, entries) ? "solved" : "playing",
  };
}

/** Puts a digit in a square, clears its notes, and takes the digit out of notes along its runs. */
function place(game: SumsGameState, cell: number, digit: number, shape = shapeOf(game)): [number[], number[]] {
  const entries = [...game.entries];
  const notes = [...game.notes];
  entries[cell] = digit;
  notes[cell] = 0;
  if (digit) for (const run of shape.at[cell]) if (run >= 0) for (const other of shape.runs[run].cells) notes[other] &= ~(1 << digit);
  return [entries, notes];
}

/** Places a digit; entering the digit already there clears it. */
export function enterDigit(game: SumsGameState, cell: number, digit: number): SumsGameState {
  if (!editable(game, cell) || digit < 1 || digit > 9) return game;
  return commit(game, ...place(game, cell, game.entries[cell] === digit ? 0 : digit));
}

export function toggleNote(game: SumsGameState, cell: number, digit: number): SumsGameState {
  if (!editable(game, cell) || game.entries[cell] || digit < 1 || digit > 9) return game;
  const notes = [...game.notes];
  notes[cell] ^= 1 << digit;
  return commit(game, game.entries, notes);
}

export function eraseCell(game: SumsGameState, cell: number): SumsGameState {
  if (!editable(game, cell) || (!game.entries[cell] && !game.notes[cell])) return game;
  const entries = [...game.entries];
  const notes = [...game.notes];
  entries[cell] = 0;
  notes[cell] = 0;
  return commit(game, entries, notes);
}

/** Clears every digit and note. Undoable; the timer keeps running. */
export function clearBoard(game: SumsGameState): SumsGameState {
  if (game.status !== "playing" || (game.entries.every((d) => !d) && game.notes.every((m) => !m))) return game;
  return commit(game, game.entries.map(() => 0), game.notes.map(() => 0));
}

export function undo(game: SumsGameState): SumsGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  const last = game.history[game.history.length - 1];
  return { ...game, ...last, history: game.history.slice(0, -1), moves: game.moves + 1 };
}

/**
 * The square a hint fills: a wrong digit first, then an empty square in the
 * run that's closest to finished.
 */
export function hintFor(game: SumsGameState, shape = shapeOf(game)): number {
  if (game.status !== "playing") return -1;
  const wrong = game.entries.findIndex((d, cell) => d && d !== game.solution[cell]);
  if (wrong >= 0) return wrong;
  const emptyIn = (run: number) => shape.runs[run].cells.filter((cell) => !game.entries[cell]).length;
  let best = -1;
  let score = Infinity;
  game.white.forEach((open, cell) => {
    if (!open || game.entries[cell]) return;
    const value = Math.min(...shape.at[cell].map(emptyIn));
    if (value < score) {
      score = value;
      best = cell;
    }
  });
  return best;
}

export function applyHint(game: SumsGameState, shape = shapeOf(game)): SumsGameState {
  const cell = hintFor(game, shape);
  if (cell < 0) return game;
  return commit(game, ...place(game, cell, game.solution[cell], shape), { hints: game.hints + 1 });
}

/** Squares holding a digit that's repeated in one of their runs. */
export function conflictsOf(game: SumsGameState, shape = shapeOf(game)): boolean[] {
  const out = game.white.map(() => false);
  for (const { cells } of shape.runs)
    for (const a of cells)
      for (const b of cells) if (a !== b && game.entries[a] && game.entries[a] === game.entries[b]) out[a] = true;
  return out;
}

/** How each run stands: "done" when full and right, "over" when it can't make its sum. */
export function runStates(game: SumsGameState, shape = shapeOf(game)): ("" | "done" | "over")[] {
  return shape.runs.map(({ cells }, i) => {
    const digits = cells.map((cell) => game.entries[cell]).filter(Boolean);
    const total = digits.reduce((a, b) => a + b, 0);
    const repeats = new Set(digits).size !== digits.length;
    if (digits.length === cells.length) return total === game.sums[i] && !repeats ? "done" : "over";
    return total >= game.sums[i] ? "over" : "";
  });
}

/** The digit sets that could still make a run's sum, given the digits already in it. */
export function combosLeft(game: SumsGameState, run: Run, sum: number): number[][] {
  const placed = run.cells.map((cell) => game.entries[cell]).filter(Boolean);
  return combosFor(run.cells.length, sum).filter((set) => placed.every((d) => set.includes(d)));
}

/** The next white square in a direction, skipping the rest; -1 at the edge. */
export function whiteToward(game: SumsGameState, from: number, dr: number, dc: number): number {
  const n = game.size;
  let [r, c] = [rowOf(from, n) + dr, colOf(from, n) + dc];
  while (r >= 0 && c >= 0 && r < n && c < n) {
    if (game.white[r * n + c]) return r * n + c;
    r += dr;
    c += dc;
  }
  return -1;
}

export const tick = (game: SumsGameState): SumsGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
