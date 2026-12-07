import { WHITE, colOf, generateLight, isWall, litBy, neighbours, rowOf, sightLines } from "./logic";
import type { Difficulty } from "../../types/session";
import type { LightGameState, LightMark } from "../../types/light";

/** Pure state transitions for Lamplight; the React hook wraps these. */

export const HISTORY_LIMIT = 200;
export const NONE = 0;
export const LAMP = 1;
export const DOT = 2;

export function newLight(difficulty: Difficulty, seed: number): LightGameState {
  const { size, board, solution } = generateLight(difficulty, seed);
  return {
    difficulty,
    size,
    seed,
    board,
    solution,
    marks: board.map(() => NONE),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

export const lampsOf = (marks: readonly LightMark[]) => marks.flatMap((mark, cell) => (mark === LAMP ? [cell] : []));

/** Everything the board shows that follows from the marks. */
export function viewOf(game: LightGameState, sight = sightLines(game.board, game.size)) {
  const { board, size: n, marks } = game;
  const lamps = lampsOf(marks);
  const lit = litBy(board, n, lamps, sight);
  /** Lamps that shine on another lamp. */
  const clash = marks.map((mark, cell) => mark === LAMP && sight[cell].some((m) => m !== cell && marks[m] === LAMP));
  /** For each numbered wall: "done" with exactly its lamps beside it, "over" with too many. */
  const clues = board.map((square, cell) => {
    if (square < 0) return "";
    const beside = neighbours(cell, n).filter((m) => marks[m] === LAMP).length;
    return beside === square ? "done" : beside > square ? "over" : "";
  });
  const whites = board.filter((square) => square === WHITE).length;
  const litCount = lit.filter((on, cell) => on && board[cell] === WHITE).length;
  return { lit, clash, clues, whites, litCount };
}

const isSolved = (game: LightGameState, marks: LightMark[]) => {
  const lamps = lampsOf(marks);
  return lamps.length === game.solution.length && lamps.every((cell, i) => cell === game.solution[i]);
};

/** Applies new marks as one undoable step. */
function commit(game: LightGameState, marks: LightMark[], extra: Partial<LightGameState> = {}): LightGameState {
  return {
    ...game,
    ...extra,
    marks,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), game.marks],
    status: isSolved(game, marks) ? "solved" : "playing",
  };
}

/** Puts a mark on a white square. */
export function setMark(game: LightGameState, cell: number, mark: LightMark): LightGameState {
  if (game.status !== "playing" || game.board[cell] !== WHITE || game.marks[cell] === mark) return game;
  return commit(
    game,
    game.marks.map((value, i) => (i === cell ? mark : value)),
  );
}

/** A tap: nothing → lamp → dot → nothing. */
export const cycleMark = (game: LightGameState, cell: number) =>
  setMark(game, cell, ((game.marks[cell] + 1) % 3) as LightMark);

export function clearAll(game: LightGameState): LightGameState {
  if (game.status !== "playing" || game.marks.every((mark) => mark === NONE)) return game;
  return commit(game, game.marks.map(() => NONE));
}

export function undo(game: LightGameState): LightGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  return {
    ...game,
    marks: game.history[game.history.length - 1],
    history: game.history.slice(0, -1),
    moves: game.moves + 1,
  };
}

/**
 * The square a hint fixes: a lamp that shouldn't be there, then a dot where
 * a lamp belongs, then a missing lamp (one next to a number first).
 */
export function hintFor(game: LightGameState): number {
  if (game.status !== "playing") return -1;
  const answer = new Set(game.solution);
  const wrongLamp = game.marks.findIndex((mark, cell) => mark === LAMP && !answer.has(cell));
  if (wrongLamp >= 0) return wrongLamp;
  const missing = game.solution.filter((cell) => game.marks[cell] !== LAMP);
  const wrongDot = missing.find((cell) => game.marks[cell] === DOT);
  if (wrongDot !== undefined) return wrongDot;
  const byNumber = missing.find((cell) => neighbours(cell, game.size).some((m) => game.board[m] >= 0));
  return byNumber ?? missing[0] ?? -1;
}

export function applyHint(game: LightGameState): LightGameState {
  const cell = hintFor(game);
  if (cell < 0) return game;
  const mark = game.solution.includes(cell) ? LAMP : NONE;
  return commit(
    game,
    game.marks.map((value, i) => (i === cell ? mark : value)),
    { hints: game.hints + 1 },
  );
}

/** The next white square in a direction, skipping walls; -1 at the edge. */
export function whiteToward(game: LightGameState, from: number, dr: number, dc: number): number {
  const n = game.size;
  let [r, c] = [rowOf(from, n) + dr, colOf(from, n) + dc];
  while (r >= 0 && c >= 0 && r < n && c < n) {
    if (!isWall(game.board[r * n + c])) return r * n + c;
    r += dr;
    c += dc;
  }
  return -1;
}

export const tick = (game: LightGameState): LightGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
