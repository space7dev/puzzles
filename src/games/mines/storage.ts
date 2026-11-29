import { MINES_LEVELS } from "./logic";
import { parseDaily } from "../../lib/daily";
import type { Difficulty } from "../../types/session";
import type {
  MinesGameState,
  MinesSettings,
  SavedMines,
} from "../../types/mines";

export const MINES_SAVE_KEY = "game:mines";
export const defaultMinesSettings: MinesSettings = {
  difficulty: "easy",
  sound: false,
};

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isFlags = (value: unknown, length: number): value is boolean[] =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((v) => typeof v === "boolean");
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Checks every field, so a damaged save can't break the board. */
export function parseMinesGame(value: unknown): MinesGameState | undefined {
  const game = value as MinesGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const { size, mines: count } = MINES_LEVELS[game.difficulty];
  const cells = size * size;
  const inRange = (cell: unknown) =>
    Number.isInteger(cell) && (cell as number) >= 0 && (cell as number) < cells;
  if (
    game.size !== size ||
    game.mineCount !== count ||
    !isCount(game.seed) ||
    !isFlags(game.revealed, cells) ||
    !isFlags(game.flagged, cells) ||
    !["ready", "playing", "won", "lost"].includes(game.status) ||
    !isCount(game.elapsed) ||
    !isCount(game.mistakes) ||
    !isCount(game.moves)
  )
    return undefined;
  if (game.status === "ready") {
    if (game.mines !== null) return undefined;
  } else if (
    !isFlags(game.mines, cells) ||
    game.mines.filter(Boolean).length !== count
  )
    return undefined;
  if (game.status === "lost") {
    if (
      !inRange(game.exploded) ||
      !game.beforeLoss ||
      !isFlags(game.beforeLoss.revealed, cells) ||
      !isFlags(game.beforeLoss.flagged, cells)
    )
      return undefined;
  } else if (game.exploded !== null || game.beforeLoss !== null) return undefined;
  return {
    difficulty: game.difficulty,
    size,
    mineCount: count,
    seed: game.seed,
    mines: game.mines,
    revealed: game.revealed,
    flagged: game.flagged,
    status: game.status,
    exploded: game.exploded,
    beforeLoss: game.beforeLoss,
    elapsed: game.elapsed,
    mistakes: game.mistakes,
    moves: game.moves,
  };
}

export function parseSavedMines(value: unknown): SavedMines {
  const saved = value as Partial<SavedMines> | undefined;
  if (saved?.version !== 1)
    return { version: 1, settings: { ...defaultMinesSettings } };
  const settings = (saved.settings ?? {}) as Partial<MinesSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultMinesSettings.difficulty,
      sound:
        typeof settings.sound === "boolean"
          ? settings.sound
          : defaultMinesSettings.sound,
    },
    game: parseMinesGame(saved.game),
    daily: parseDaily(saved.daily, parseMinesGame),
  };
}
