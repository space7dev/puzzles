import {
  CELLS,
  PEERS,
  candidatesFor,
  generateSudoku,
  isComplete,
} from "./logic";
import type { Difficulty } from "../../types/session";
import type { SudokuGameState } from "../../types/sudoku";

/** Pure state transitions for a Sudoku game; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

export function newGame(difficulty: Difficulty, seed: number): SudokuGameState {
  const { puzzle, solution } = generateSudoku(difficulty, seed);
  return {
    difficulty,
    seed,
    puzzle,
    solution,
    entries: Array(CELLS).fill(0),
    notes: Array(CELLS).fill(0),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

export const valuesOf = (game: SudokuGameState) =>
  game.puzzle.map((given, cell) => given || game.entries[cell]);

const editable = (game: SudokuGameState, cell: number) =>
  game.status === "playing" && cell >= 0 && cell < CELLS && !game.puzzle[cell];

/** Records an undoable change and checks for completion. */
function commit(
  game: SudokuGameState,
  entries: number[],
  notes: number[],
  extra: Partial<SudokuGameState> = {},
): SudokuGameState {
  const values = game.puzzle.map((given, cell) => given || entries[cell]);
  return {
    ...game,
    ...extra,
    entries,
    notes,
    moves: game.moves + 1,
    history: [
      ...game.history.slice(-(HISTORY_LIMIT - 1)),
      { entries: game.entries, notes: game.notes },
    ],
    status: isComplete(values, game.solution) ? "solved" : "playing",
  };
}

function place(
  game: SudokuGameState,
  cell: number,
  digit: number,
): [number[], number[]] {
  const entries = [...game.entries];
  const notes = [...game.notes];
  entries[cell] = digit;
  notes[cell] = 0;
  if (digit) for (const peer of PEERS[cell]) notes[peer] &= ~(1 << digit);
  return [entries, notes];
}

/** Places a digit; entering the digit already in the cell clears it. */
export function enterDigit(
  game: SudokuGameState,
  cell: number,
  digit: number,
): SudokuGameState {
  if (!editable(game, cell) || digit < 1 || digit > 9) return game;
  const next = game.entries[cell] === digit ? 0 : digit;
  return commit(game, ...place(game, cell, next));
}

export function toggleNote(
  game: SudokuGameState,
  cell: number,
  digit: number,
): SudokuGameState {
  if (!editable(game, cell) || game.entries[cell] || digit < 1 || digit > 9)
    return game;
  const notes = [...game.notes];
  notes[cell] ^= 1 << digit;
  return commit(game, game.entries, notes);
}

export function eraseCell(
  game: SudokuGameState,
  cell: number,
): SudokuGameState {
  if (!editable(game, cell) || (!game.entries[cell] && !game.notes[cell]))
    return game;
  const entries = [...game.entries];
  const notes = [...game.notes];
  entries[cell] = 0;
  notes[cell] = 0;
  return commit(game, entries, notes);
}

/** Clears every entry and note. Undoable; the timer keeps running. */
export function clearBoard(game: SudokuGameState): SudokuGameState {
  if (
    game.status !== "playing" ||
    (game.entries.every((v) => !v) && game.notes.every((v) => !v))
  )
    return game;
  return commit(game, Array(CELLS).fill(0), Array(CELLS).fill(0));
}

export function undo(game: SudokuGameState): SudokuGameState {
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
 * Chooses which cell a hint should fill: the selected cell if it is empty
 * or wrong; otherwise the first wrong entry; otherwise the empty cell with
 * the fewest candidates (the one a person is most likely to find next).
 */
export function hintTarget(
  game: SudokuGameState,
  selected: number | null,
): number {
  const needsHelp = (cell: number) =>
    !game.puzzle[cell] && game.entries[cell] !== game.solution[cell];
  if (selected !== null && needsHelp(selected)) return selected;
  const wrong = game.entries.findIndex(
    (value, cell) => value && value !== game.solution[cell],
  );
  if (wrong >= 0) return wrong;
  const values = valuesOf(game);
  let best = -1;
  let fewest = 10;
  for (let cell = 0; cell < CELLS; cell++) {
    if (values[cell]) continue;
    let count = 0;
    for (let m = candidatesFor(values, cell); m; m &= m - 1) count++;
    if (count < fewest) {
      best = cell;
      fewest = count;
    }
  }
  return best;
}

export function applyHint(
  game: SudokuGameState,
  cell: number,
): SudokuGameState {
  if (!editable(game, cell) || game.entries[cell] === game.solution[cell])
    return game;
  return commit(game, ...place(game, cell, game.solution[cell]), {
    hints: game.hints + 1,
  });
}

export const tick = (game: SudokuGameState): SudokuGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;

/** How many of each digit (index 1–9) are on the board. */
export function digitCounts(values: number[]): number[] {
  const counts = Array(10).fill(0);
  for (const value of values) counts[value]++;
  return counts;
}
