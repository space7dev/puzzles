import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type SudokuSnapshot = { entries: number[]; notes: number[] };

export type SudokuGameState = {
  difficulty: Difficulty;
  seed: number;
  /** Givens; 0 where the player fills in. */
  puzzle: number[];
  solution: number[];
  /** The player's digits; always 0 on given cells. */
  entries: number[];
  /** Pencil marks as bitmasks (bit d = digit d). */
  notes: number[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: SudokuSnapshot[];
};

export type SudokuSettings = {
  difficulty: Difficulty;
  sound: boolean;
  showConflicts: boolean;
};

export type SavedSudoku = {
  version: 1;
  settings: SudokuSettings;
  game?: SudokuGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<SudokuGameState>;
};
