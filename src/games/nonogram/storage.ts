import { parseDaily } from "../../lib/daily";
import { NONOGRAM_SIZES } from "./logic";
import type { Difficulty } from "../../types/session";
import type {
  Mark,
  NonogramGameState,
  NonogramSettings,
  NonogramSource,
  SavedNonogram,
} from "../../types/nonogram";

export const NONOGRAM_SAVE_KEY = "game:nonogram";
export const defaultNonogramSettings: NonogramSettings = {
  difficulty: "easy",
  sound: false,
  source: "random",
  pictureId: null,
  zoom: false,
};

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const sources: readonly NonogramSource[] = ["random", "picture"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isMarks = (value: unknown, length: number): value is Mark[] =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((v) => v === 0 || v === 1 || v === 2);
const isNameOrNull = (value: unknown) =>
  value === null || typeof value === "string";

/** Checks every field, so a damaged save can't break the board. */
export function parseNonogramGame(value: unknown): NonogramGameState | undefined {
  const game = value as NonogramGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const size = NONOGRAM_SIZES[game.difficulty];
  const cells = size * size;
  if (
    game.size !== size ||
    !isCount(game.seed) ||
    !sources.includes(game.source) ||
    !isNameOrNull(game.pictureId) ||
    !isNameOrNull(game.pictureName) ||
    !Array.isArray(game.solution) ||
    game.solution.length !== cells ||
    !game.solution.every((v) => typeof v === "boolean") ||
    !Array.isArray(game.givens) ||
    new Set(game.givens).size !== game.givens.length ||
    !game.givens.every((c) => Number.isInteger(c) && c >= 0 && c < cells) ||
    !isMarks(game.marks, cells) ||
    !game.givens.every((c) => game.marks[c] === (game.solution[c] ? 1 : 2)) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  return {
    difficulty: game.difficulty,
    size,
    seed: game.seed,
    source: game.source,
    pictureId: game.pictureId,
    pictureName: game.pictureName,
    solution: game.solution,
    givens: game.givens,
    marks: game.marks,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: game.status,
    // A damaged undo history is dropped rather than discarding the game.
    history: game.history.every((step) => isMarks(step, cells))
      ? game.history
      : [],
  };
}

export function parseSavedNonogram(value: unknown): SavedNonogram {
  const saved = value as Partial<SavedNonogram> | undefined;
  if (saved?.version !== 1)
    return { version: 1, settings: { ...defaultNonogramSettings } };
  const settings = (saved.settings ?? {}) as Partial<NonogramSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultNonogramSettings.difficulty,
      sound:
        typeof settings.sound === "boolean"
          ? settings.sound
          : defaultNonogramSettings.sound,
      source: sources.includes(settings.source as NonogramSource)
        ? (settings.source as NonogramSource)
        : defaultNonogramSettings.source,
      pictureId:
        typeof settings.pictureId === "string" ? settings.pictureId : null,
      zoom: settings.zoom === true,
    },
    game: parseNonogramGame(saved.game),
    daily: parseDaily(saved.daily, parseNonogramGame),
  };
}
