import { PIPE_SIZES, currentMasks, distinctTurns, generatePipes, isConnected, rotateMask } from "./logic";
import type { Difficulty } from "../../types/session";
import type { PipesGameState } from "../../types/pipes";

/** Pure state transitions for Pipe Connect; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

export function newPipes(difficulty: Difficulty, seed: number): PipesGameState {
  const size = PIPE_SIZES[difficulty];
  const { pipes, rotations, source } = generatePipes(size, seed);
  return {
    difficulty,
    size,
    seed,
    pipes,
    rotations,
    locked: Array(size * size).fill(false),
    source,
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

export const masksOf = (game: PipesGameState) => currentMasks(game.pipes, game.rotations);

function withRotation(game: PipesGameState, cell: number, turn: number, record: boolean): PipesGameState {
  const rotations = [...game.rotations];
  rotations[cell] = (((rotations[cell] + turn) % 4) + 4) % 4;
  const next = { ...game, rotations, moves: game.moves + 1 };
  const solved = isConnected(currentMasks(game.pipes, rotations), game.size, game.source);
  return {
    ...next,
    status: solved ? "solved" : "playing",
    history: record
      ? [...game.history.slice(-(HISTORY_LIMIT - 1)), { cell, turn }]
      : game.history,
  };
}

/** Turns a tile a quarter turn (clockwise by default). Locked tiles don't turn. */
export function rotate(game: PipesGameState, cell: number, turn = 1): PipesGameState {
  if (game.status !== "playing" || game.locked[cell] || cell < 0 || cell >= game.pipes.length)
    return game;
  return withRotation(game, cell, turn, true);
}

export function toggleLock(game: PipesGameState, cell: number): PipesGameState {
  if (game.status !== "playing") return game;
  const locked = [...game.locked];
  locked[cell] = !locked[cell];
  return { ...game, locked };
}

export function undo(game: PipesGameState): PipesGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  const { cell, turn } = game.history[game.history.length - 1];
  return { ...withRotation(game, cell, -turn, false), history: game.history.slice(0, -1) };
}

/** True when a tile currently points the same way as in the generated solution. */
export const isAligned = (game: PipesGameState, cell: number) =>
  rotateMask(game.pipes[cell], game.rotations[cell]) === game.pipes[cell];

/**
 * A hint turns one misaligned tile to its solution orientation and locks it.
 * Prefers tiles next to the water, so the network grows outward naturally.
 */
export function hintTarget(game: PipesGameState, reached: Set<number>): number {
  // Includes tiles the player locked the wrong way round.
  const misaligned = game.pipes
    .map((_, cell) => cell)
    .filter((cell) => !isAligned(game, cell));
  const near = misaligned.find((cell) =>
    [cell - 1, cell + 1, cell - game.size, cell + game.size].some((n) => reached.has(n)),
  );
  return near ?? misaligned[0] ?? -1;
}

export function applyHint(game: PipesGameState, cell: number): PipesGameState {
  if (game.status !== "playing" || cell < 0) return game;
  const locked = [...game.locked];
  locked[cell] = true;
  // Fewest turns to the solution orientation (counting symmetric pieces).
  const period = distinctTurns(game.pipes[cell]);
  const needed = ((4 - game.rotations[cell]) % 4) % period;
  const rotated = needed ? withRotation(game, cell, needed, false) : { ...game, moves: game.moves + 1 };
  return { ...rotated, locked, hints: game.hints + 1, history: game.history.filter((h) => h.cell !== cell) };
}

export const tick = (game: PipesGameState): PipesGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
