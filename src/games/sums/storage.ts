import { parseDaily } from "../../lib/daily";
import { SUMS_LEVELS, isFullSolution, runsOf } from "./logic";
import type { Difficulty } from "../../types/session";
import type { SavedSums, SumsGameState, SumsSettings, SumsSnapshot } from "../../types/sums";

export const SUMS_SAVE_KEY = "game:sums";
export const defaultSumsSettings: SumsSettings = { difficulty: "easy", sound: false, combos: true };

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Digits 0 to 9 and notes as bitmasks of 1 to 9, only on white squares. */
export function isValidSnapshot(value: unknown, white: boolean[]): boolean {
  const snapshot = value as SumsSnapshot | undefined;
  return (
    !!snapshot &&
    Array.isArray(snapshot.entries) &&
    Array.isArray(snapshot.notes) &&
    snapshot.entries.length === white.length &&
    snapshot.notes.length === white.length &&
    snapshot.entries.every((d, cell) => Number.isInteger(d) && d >= 0 && d <= 9 && (white[cell] || d === 0)) &&
    snapshot.notes.every((m, cell) => Number.isInteger(m) && m >= 0 && m <= 0b1111111110 && !(m & 1) && (white[cell] || m === 0))
  );
}

/** Checks every field, so a damaged save can't break the board. */
export function parseSumsGame(value: unknown): SumsGameState | undefined {
  const game = value as SumsGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const n = SUMS_LEVELS[game.difficulty].size;
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    !Array.isArray(game.white) ||
    game.white.length !== n * n ||
    !game.white.every((open, cell) => typeof open === "boolean" && (!open || (cell >= n && cell % n > 0))) ||
    !Array.isArray(game.sums) ||
    !Array.isArray(game.solution) ||
    !runsOf(game.white, n).length ||
    !isFullSolution(game.white, game.sums, n, game.solution) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  // Damaged digits or undo steps are dropped rather than losing the puzzle.
  const valid = isValidSnapshot(game, game.white);
  const entries = valid ? game.entries : game.white.map(() => 0);
  const notes = valid ? game.notes : game.white.map(() => 0);
  const solved = game.white.every((open, cell) => !open || entries[cell] === game.solution[cell]);
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    white: game.white,
    sums: game.sums,
    solution: game.solution,
    entries,
    notes,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: solved ? "solved" : "playing",
    history: game.history.every((step) => isValidSnapshot(step, game.white))
      ? game.history.map(({ entries, notes }) => ({ entries, notes }))
      : [],
  };
}

export function parseSavedSums(value: unknown): SavedSums {
  const saved = value as Partial<SavedSums> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultSumsSettings } };
  const settings = (saved.settings ?? {}) as Partial<SumsSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultSumsSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultSumsSettings.sound,
      combos: typeof settings.combos === "boolean" ? settings.combos : defaultSumsSettings.combos,
    },
    game: parseSumsGame(saved.game),
    daily: parseDaily(saved.daily, parseSumsGame),
  };
}
