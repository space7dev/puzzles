import { generateCages, meetsTarget } from "./logic";
import type { Difficulty } from "../../types/session";
import type { CagesGameState } from "../../types/cages";

/** Pure state transitions for Math Cages; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

export function newCages(difficulty: Difficulty, seed: number): CagesGameState {
  const { size, cages, solution } = generateCages(difficulty, seed);
  const entries = Array<number>(size * size).fill(0);
  // One-cell cages show their number, so it is filled in from the start.
  for (const cage of cages) if (cage.op === "=") entries[cage.cells[0]] = cage.target;
  return {
    difficulty,
    size,
    seed,
    cages,
    solution,
    entries,
    notes: Array(size * size).fill(0),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

/** Cells whose number is given (one-cell cages). */
export function givenCells(game: CagesGameState): Set<number> {
  return new Set(game.cages.filter((cage) => cage.op === "=").map((cage) => cage.cells[0]));
}

export const peersOf = (cell: number, n: number) => {
  const row = Math.floor(cell / n);
  const col = cell % n;
  const peers: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i !== col) peers.push(row * n + i);
    if (i !== row) peers.push(i * n + col);
  }
  return peers;
};

const editable = (game: CagesGameState, cell: number) =>
  game.status === "playing" &&
  cell >= 0 &&
  cell < game.size * game.size &&
  !givenCells(game).has(cell);

function commit(
  game: CagesGameState,
  entries: number[],
  notes: number[],
  extra: Partial<CagesGameState> = {},
): CagesGameState {
  return {
    ...game,
    ...extra,
    entries,
    notes,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), { entries: game.entries, notes: game.notes }],
    status: entries.every((value, cell) => value === game.solution[cell]) ? "solved" : "playing",
  };
}

function place(game: CagesGameState, cell: number, value: number): [number[], number[]] {
  const entries = [...game.entries];
  const notes = [...game.notes];
  entries[cell] = value;
  notes[cell] = 0;
  if (value) for (const peer of peersOf(cell, game.size)) notes[peer] &= ~(1 << value);
  return [entries, notes];
}

/** Places a number; entering the number already in the cell clears it. */
export function enterNumber(game: CagesGameState, cell: number, value: number): CagesGameState {
  if (!editable(game, cell) || value < 1 || value > game.size) return game;
  return commit(game, ...place(game, cell, game.entries[cell] === value ? 0 : value));
}

export function toggleNote(game: CagesGameState, cell: number, value: number): CagesGameState {
  if (!editable(game, cell) || game.entries[cell] || value < 1 || value > game.size) return game;
  const notes = [...game.notes];
  notes[cell] ^= 1 << value;
  return commit(game, game.entries, notes);
}

export function eraseCell(game: CagesGameState, cell: number): CagesGameState {
  if (!editable(game, cell) || (!game.entries[cell] && !game.notes[cell])) return game;
  const entries = [...game.entries];
  const notes = [...game.notes];
  entries[cell] = 0;
  notes[cell] = 0;
  return commit(game, entries, notes);
}

/** Clears everything the player entered (given numbers stay). Undoable. */
export function clearBoard(game: CagesGameState): CagesGameState {
  const givens = givenCells(game);
  const entries = game.entries.map((value, cell) => (givens.has(cell) ? value : 0));
  if (
    game.status !== "playing" ||
    (entries.every((value, cell) => value === game.entries[cell]) && game.notes.every((n) => !n))
  )
    return game;
  return commit(game, entries, Array(game.entries.length).fill(0));
}

export function undo(game: CagesGameState): CagesGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  const last = game.history[game.history.length - 1];
  return {
    ...game,
    entries: last.entries,
    notes: last.notes,
    history: game.history.slice(0, -1),
    moves: game.moves + 1,
  };
}

/**
 * Which cell a hint fills: the selected cell if it is empty or wrong;
 * otherwise the first wrong number; otherwise an empty cell in the cage
 * that is closest to finished (the one a person would look at next).
 */
export function hintTarget(game: CagesGameState, selected: number | null): number {
  const givens = givenCells(game);
  const needsHelp = (cell: number) => !givens.has(cell) && game.entries[cell] !== game.solution[cell];
  if (selected !== null && needsHelp(selected)) return selected;
  const wrong = game.entries.findIndex((value, cell) => value && value !== game.solution[cell]);
  if (wrong >= 0) return wrong;
  let best = -1;
  let fewest = Infinity;
  for (const cage of game.cages) {
    const empty = cage.cells.filter((cell) => !game.entries[cell]);
    if (empty.length && empty.length < fewest) {
      fewest = empty.length;
      best = empty[0];
    }
  }
  return best;
}

export function applyHint(game: CagesGameState, cell: number): CagesGameState {
  if (!editable(game, cell) || game.entries[cell] === game.solution[cell]) return game;
  return commit(game, ...place(game, cell, game.solution[cell]), { hints: game.hints + 1 });
}

export const tick = (game: CagesGameState): CagesGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;

/**
 * Cells that break a rule: a number repeated in a row or column, or a full
 * cage that misses its target. Also returns those cages, to mark their labels.
 */
export function findConflicts(game: CagesGameState): { cells: Set<number>; cages: Set<number> } {
  const n = game.size;
  const cells = new Set<number>();
  for (let cell = 0; cell < n * n; cell++) {
    const value = game.entries[cell];
    if (value && peersOf(cell, n).some((peer) => game.entries[peer] === value)) cells.add(cell);
  }
  const cages = new Set<number>();
  for (const [i, cage] of game.cages.entries()) {
    const values = cage.cells.map((cell) => game.entries[cell]);
    if (values.every(Boolean) && !meetsTarget(cage.op, cage.target, values)) {
      cages.add(i);
      for (const cell of cage.cells) cells.add(cell);
    }
  }
  return { cells, cages };
}

/** How many of each number (index 1..n) are on the board. */
export function numberCounts(game: CagesGameState): number[] {
  const counts = Array(game.size + 1).fill(0);
  for (const value of game.entries) counts[value]++;
  return counts;
}
