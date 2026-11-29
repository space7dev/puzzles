import { CELLS, conflicts } from "./logic";
import { parseDaily } from "../../lib/daily";
import type { Difficulty } from "../../types/session";
import type {
  SavedSudoku,
  SudokuGameState,
  SudokuSettings,
  SudokuSnapshot,
} from "../../types/sudoku";

export const SUDOKU_SAVE_KEY = "game:sudoku";

export const defaultSudokuSettings: SudokuSettings = {
  difficulty: "medium",
  sound: false,
  showConflicts: true,
};

const MAX_NOTES = 0b1111111110;
const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];

const isGrid = (value: unknown, min: number, max: number): value is number[] =>
  Array.isArray(value) &&
  value.length === CELLS &&
  value.every((n) => Number.isInteger(n) && n >= min && n <= max);

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

function parseSettings(value: unknown): SudokuSettings {
  const saved = (value ?? {}) as Partial<SudokuSettings>;
  return {
    difficulty: difficulties.includes(saved.difficulty as Difficulty)
      ? (saved.difficulty as Difficulty)
      : defaultSudokuSettings.difficulty,
    sound:
      typeof saved.sound === "boolean"
        ? saved.sound
        : defaultSudokuSettings.sound,
    showConflicts:
      typeof saved.showConflicts === "boolean"
        ? saved.showConflicts
        : defaultSudokuSettings.showConflicts,
  };
}

function isSnapshot(
  value: unknown,
  puzzle: number[],
): value is SudokuSnapshot {
  const snapshot = value as SudokuSnapshot | undefined;
  return (
    isGrid(snapshot?.entries, 0, 9) &&
    isGrid(snapshot?.notes, 0, MAX_NOTES) &&
    snapshot.entries.every((value, cell) => !puzzle[cell] || !value)
  );
}

/** Checks every field, so a damaged save can't break the board. */
export function parseGame(value: unknown): SudokuGameState | undefined {
  const game = value as SudokuGameState | undefined;
  if (
    !game ||
    !difficulties.includes(game.difficulty) ||
    !isCount(game.seed) ||
    !isGrid(game.puzzle, 0, 9) ||
    !isGrid(game.solution, 1, 9) ||
    conflicts(game.solution).size > 0 ||
    !game.puzzle.every((given, cell) => !given || given === game.solution[cell])
  )
    return undefined;
  const board = { entries: game.entries, notes: game.notes };
  if (
    !isSnapshot(board, game.puzzle) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  return {
    difficulty: game.difficulty,
    seed: game.seed,
    puzzle: game.puzzle,
    solution: game.solution,
    entries: game.entries,
    notes: game.notes,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: game.status,
    // A damaged undo history is dropped rather than discarding the game.
    history: game.history.every((step) => isSnapshot(step, game.puzzle))
      ? game.history
      : [],
  };
}

export function parseSavedSudoku(value: unknown): SavedSudoku {
  const saved = value as Partial<SavedSudoku> | undefined;
  if (saved?.version !== 1)
    return { version: 1, settings: { ...defaultSudokuSettings } };
  return {
    version: 1,
    settings: parseSettings(saved.settings),
    game: parseGame(saved.game),
    daily: parseDaily(saved.daily, parseGame),
  };
}
