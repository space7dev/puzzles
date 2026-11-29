import {
  NONOGRAM_SIZES,
  cluesFor,
  cluesOf,
  generateNonogram,
  lineSolve,
  nonogramFromPicture,
  type Known,
} from "./logic";
import type { Difficulty } from "../../types/session";
import type { Mark, NonogramGameState } from "../../types/nonogram";

/** Pure state transitions for Nonogram; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

export type PictureInput = { id: string; name: string; luminance: number[] };

export function newPuzzle(
  difficulty: Difficulty,
  seed: number,
  picture?: PictureInput,
): NonogramGameState {
  const size = NONOGRAM_SIZES[difficulty];
  const { solution, givens } = picture
    ? nonogramFromPicture(picture.luminance, seed)
    : generateNonogram(size, seed);
  const marks: Mark[] = Array(size * size).fill(0);
  for (const cell of givens) marks[cell] = solution[cell] ? 1 : 2;
  return {
    difficulty,
    size,
    seed,
    source: picture ? "picture" : "random",
    pictureId: picture?.id ?? null,
    pictureName: picture?.name ?? null,
    solution,
    givens,
    marks,
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

/** Solved when exactly the solution's cells are filled (crosses are optional). */
export const isSolved = (solution: boolean[], marks: Mark[]) =>
  solution.every((filled, cell) => filled === (marks[cell] === 1));

function commit(
  game: NonogramGameState,
  marks: Mark[],
  extra: Partial<NonogramGameState> = {},
): NonogramGameState {
  const solved = isSolved(game.solution, marks);
  return {
    ...game,
    ...extra,
    // When solved, cross out the rest so the finished picture reads clearly.
    marks: solved ? game.solution.map((f) => (f ? 1 : 2)) : marks,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), game.marks],
    status: solved ? "solved" : "playing",
  };
}

/** The value a stroke starting on a cell with `mark` paints in `mode`. */
export const strokeValue = (mark: Mark, mode: "fill" | "cross"): Mark =>
  mode === "fill" ? (mark === 1 ? 0 : 1) : mark === 2 ? 0 : 2;

/**
 * Cells covered by a drag from `start` to `end`, locked to a single row or
 * column (whichever the drag moved along more).
 */
export function strokeCells(start: number, end: number, size: number): number[] {
  const [r0, c0] = [Math.floor(start / size), start % size];
  const [r1, c1] = [Math.floor(end / size), end % size];
  const horizontal = Math.abs(c1 - c0) >= Math.abs(r1 - r0);
  const cells: number[] = [];
  if (horizontal)
    for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++)
      cells.push(r0 * size + c);
  else
    for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++)
      cells.push(r * size + c0);
  return cells;
}

/**
 * Which cells a stroke changes. Clearing only clears marks like the first
 * one; painting fills unknown cells (and ones like the first cell) but never
 * paints over the other kind of mark. Givens never change.
 */
export function strokeTargets(
  game: NonogramGameState,
  cells: number[],
  value: Mark,
  startMark: Mark,
): number[] {
  const locked = new Set(game.givens);
  return cells.filter((cell) => {
    const mark = game.marks[cell];
    if (locked.has(cell) || mark === value) return false;
    return value === 0 ? mark === startMark : mark === 0 || mark === startMark;
  });
}

export function applyMarks(
  game: NonogramGameState,
  cells: number[],
  value: Mark,
): NonogramGameState {
  if (game.status !== "playing") return game;
  const locked = new Set(game.givens);
  const marks = [...game.marks];
  let changed = false;
  for (const cell of cells)
    if (!locked.has(cell) && marks[cell] !== value) {
      marks[cell] = value;
      changed = true;
    }
  return changed ? commit(game, marks) : game;
}

export function undo(game: NonogramGameState): NonogramGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  return {
    ...game,
    marks: game.history[game.history.length - 1],
    history: game.history.slice(0, -1),
    moves: game.moves + 1,
  };
}

export function clearMarks(game: NonogramGameState): NonogramGameState {
  if (game.status !== "playing") return game;
  const locked = new Set(game.givens);
  if (game.marks.every((mark, cell) => !mark || locked.has(cell))) return game;
  return commit(
    game,
    game.marks.map((mark, cell) => (locked.has(cell) ? mark : 0)),
  );
}

/**
 * Which cell a hint should fix: first any wrong mark; otherwise a cell that
 * line logic can deduce from the correct marks (preferring filled cells),
 * so the hint is always a step a person could have found.
 */
export function hintTarget(game: NonogramGameState): number {
  const { solution, marks, size } = game;
  const wrong = marks.findIndex(
    (mark, cell) => (mark === 1 && !solution[cell]) || (mark === 2 && solution[cell]),
  );
  if (wrong >= 0) return wrong;
  const { rows, cols } = cluesFor(solution, size);
  const known: Known[] = marks.map((mark) => (mark === 1 ? 1 : mark === 2 ? 0 : -1));
  const { grid } = lineSolve(rows, cols, known, 1);
  const deduced = grid.flatMap((v, cell) =>
    v !== -1 && marks[cell] === 0 ? [cell] : [],
  );
  const pick =
    deduced.find((cell) => solution[cell]) ??
    deduced[0] ??
    marks.findIndex((mark, cell) => mark === 0 && solution[cell]);
  return pick ?? -1;
}

export function applyHint(game: NonogramGameState, cell: number): NonogramGameState {
  if (game.status !== "playing" || cell < 0) return game;
  const marks = [...game.marks];
  marks[cell] = game.solution[cell] ? 1 : 2;
  return commit(game, marks, { hints: game.hints + 1 });
}

export const tick = (game: NonogramGameState): NonogramGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;

/** True when a line's filled marks already match its clue. */
export const lineMatches = (clue: number[], marks: Mark[]) => {
  const runs = cluesOf(marks.map((mark) => mark === 1));
  return runs.length === clue.length && runs.every((run, i) => run === clue[i]);
};
