import { parseDaily } from "../../lib/daily";
import { PIPE_SIZES, isConnected } from "./logic";
import type { Difficulty } from "../../types/session";
import type { PipesGameState, PipesSettings, SavedPipes } from "../../types/pipes";

export const PIPES_SAVE_KEY = "game:pipes";
export const defaultPipesSettings: PipesSettings = { difficulty: "easy", sound: false };

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isInts = (value: unknown, length: number, max: number): value is number[] =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((v) => Number.isInteger(v) && v >= 0 && v <= max);

/** Checks every field, including that the pipes really form a network. */
export function parsePipesGame(value: unknown): PipesGameState | undefined {
  const game = value as PipesGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const size = PIPE_SIZES[game.difficulty];
  const cells = size * size;
  if (
    game.size !== size ||
    !isCount(game.seed) ||
    !isInts(game.pipes, cells, 15) ||
    !isInts(game.rotations, cells, 3) ||
    !Array.isArray(game.locked) ||
    game.locked.length !== cells ||
    !game.locked.every((v) => typeof v === "boolean") ||
    !Number.isInteger(game.source) ||
    game.source < 0 ||
    game.source >= cells ||
    // The generated orientation must be a complete, leak-free network.
    !isConnected(game.pipes, size, game.source) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  const history = game.history.every(
    (h) => Number.isInteger(h?.cell) && h.cell >= 0 && h.cell < cells && (h.turn === 1 || h.turn === -1),
  )
    ? game.history
    : [];
  return {
    difficulty: game.difficulty,
    size,
    seed: game.seed,
    pipes: game.pipes,
    rotations: game.rotations,
    locked: game.locked,
    source: game.source,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: game.status,
    history,
  };
}

export function parseSavedPipes(value: unknown): SavedPipes {
  const saved = value as Partial<SavedPipes> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultPipesSettings } };
  const settings = (saved.settings ?? {}) as Partial<PipesSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultPipesSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultPipesSettings.sound,
    },
    game: parsePipesGame(saved.game),
    daily: parseDaily(saved.daily, parsePipesGame),
  };
}
