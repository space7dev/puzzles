import { parseDaily } from "../../lib/daily";
import { WORDS_LEVELS, themeById } from "./logic";
import type { Difficulty } from "../../types/session";
import type { SavedWords, WordsGameState, WordsSettings } from "../../types/words";

export const WORDS_SAVE_KEY = "game:words";
export const defaultWordsSettings: WordsSettings = { difficulty: "easy", sound: false, theme: "any" };

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isCellList = (value: unknown, cells: number) =>
  Array.isArray(value) &&
  new Set(value).size === value.length &&
  value.every((c) => Number.isInteger(c) && c >= 0 && c < cells);

/** Checks every field, including that each word really is on the grid. */
export function parseWordsGame(value: unknown): WordsGameState | undefined {
  const game = value as WordsGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const { size } = WORDS_LEVELS[game.difficulty];
  const cells = size * size;
  const validWords =
    Array.isArray(game.words) &&
    game.words.length > 0 &&
    game.words.every(
      (w) =>
        typeof w?.word === "string" &&
        /^[A-Z]{2,}$/.test(w.word) &&
        isCellList(w.cells, cells) &&
        w.cells.length === w.word.length &&
        w.cells.every((cell, i) => game.letters?.[cell] === w.word[i]),
    );
  if (
    game.size !== size ||
    !isCount(game.seed) ||
    typeof game.themeId !== "string" ||
    typeof game.themeName !== "string" ||
    !Array.isArray(game.letters) ||
    game.letters.length !== cells ||
    !game.letters.every((l) => typeof l === "string" && /^[A-Z]$/.test(l)) ||
    !validWords ||
    !Array.isArray(game.found) ||
    new Set(game.found).size !== game.found.length ||
    !game.found.every((i) => Number.isInteger(i) && i >= 0 && i < game.words.length) ||
    !isCellList(game.hinted, cells) ||
    !isCount(game.hints) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !["playing", "solved"].includes(game.status)
  )
    return undefined;
  return {
    difficulty: game.difficulty,
    size,
    seed: game.seed,
    themeId: game.themeId,
    themeName: game.themeName,
    letters: game.letters,
    words: game.words,
    found: game.found,
    hinted: game.hinted,
    hints: game.hints,
    moves: game.moves,
    elapsed: game.elapsed,
    status: game.status,
  };
}

export function parseSavedWords(value: unknown): SavedWords {
  const saved = value as Partial<SavedWords> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultWordsSettings } };
  const settings = (saved.settings ?? {}) as Partial<WordsSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultWordsSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultWordsSettings.sound,
      theme:
        settings.theme === "any" || (typeof settings.theme === "string" && themeById(settings.theme))
          ? settings.theme
          : defaultWordsSettings.theme,
    },
    game: parseWordsGame(saved.game),
    daily: parseDaily(saved.daily, parseWordsGame),
  };
}
