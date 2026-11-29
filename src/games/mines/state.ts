import {
  MINES_LEVELS,
  adjacentCounts,
  floodReveal,
  generateMines,
  neighbors,
} from "./logic";
import type { Difficulty } from "../../types/session";
import type { MinesGameState } from "../../types/mines";

/** Pure state transitions for Mine Finder; the React hook wraps these. */

export function newBoard(difficulty: Difficulty, seed: number): MinesGameState {
  const { size, mines } = MINES_LEVELS[difficulty];
  return {
    difficulty,
    size,
    mineCount: mines,
    seed,
    mines: null,
    revealed: Array(size * size).fill(false),
    flagged: Array(size * size).fill(false),
    status: "ready",
    exploded: null,
    beforeLoss: null,
    elapsed: 0,
    mistakes: 0,
    moves: 0,
  };
}

const inBoard = (game: MinesGameState, cell: number) =>
  Number.isInteger(cell) && cell >= 0 && cell < game.size * game.size;

/**
 * Reveals a hidden cell. On a revealed number whose flags are all placed,
 * reveals its other hidden neighbours ("chording"). The first reveal places
 * the mines, keeping that cell and its neighbours clear.
 */
export function reveal(game: MinesGameState, cell: number): MinesGameState {
  if (!inBoard(game, cell) || game.flagged[cell]) return game;
  if (game.status !== "ready" && game.status !== "playing") return game;
  const mines =
    game.mines ??
    generateMines(
      { size: game.size, mines: game.mineCount },
      cell,
      game.seed,
    );
  const counts = adjacentCounts(mines, game.size);

  let targets = [cell];
  if (game.revealed[cell]) {
    const around = neighbors(cell, game.size);
    const flags = around.filter((n) => game.flagged[n]).length;
    targets = around.filter((n) => !game.revealed[n] && !game.flagged[n]);
    if (!counts[cell] || flags !== counts[cell] || !targets.length) return game;
  }

  const revealed = [...game.revealed];
  const hit = targets.find((target) => mines[target]);
  for (const target of targets)
    if (mines[target]) revealed[target] = true;
    else floodReveal(revealed, target, counts, game.size, game.flagged);

  const base = { ...game, mines, revealed, moves: game.moves + 1 };
  if (hit !== undefined)
    return {
      ...base,
      status: "lost",
      exploded: hit,
      beforeLoss: { revealed: game.revealed, flagged: game.flagged },
    };
  const won = mines.every((mine, i) => mine || revealed[i]);
  return won
    ? { ...base, status: "won", flagged: [...mines] }
    : { ...base, status: "playing" };
}

export function toggleFlag(game: MinesGameState, cell: number): MinesGameState {
  if (game.status !== "playing" || !inBoard(game, cell) || game.revealed[cell])
    return game;
  const flagged = [...game.flagged];
  flagged[cell] = !flagged[cell];
  return { ...game, flagged, moves: game.moves + 1 };
}

/** Every board can be solved without guessing, so a loss is a slip: allow taking it back. */
export function undoMistake(game: MinesGameState): MinesGameState {
  if (game.status !== "lost" || !game.beforeLoss) return game;
  return {
    ...game,
    ...game.beforeLoss,
    status: "playing",
    exploded: null,
    beforeLoss: null,
    mistakes: game.mistakes + 1,
  };
}

/**
 * The daily field: everyone opens the same middle cell first, so everyone
 * gets the same mines. It starts with that area already open.
 */
export function dailyBoard(seed: number): MinesGameState {
  const game = newBoard("medium", seed);
  const middle = Math.floor(game.size / 2);
  return reveal(game, middle * game.size + middle);
}

export const tick = (game: MinesGameState): MinesGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;

export const flagsLeft = (game: MinesGameState) =>
  game.mineCount - game.flagged.filter(Boolean).length;
