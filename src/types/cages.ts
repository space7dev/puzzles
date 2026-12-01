import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

/** "=" is a one-cell cage: its number is given. */
export type CageOp = "+" | "-" | "×" | "÷" | "=";

export type Cage = { cells: number[]; op: CageOp; target: number };

export type CagesSnapshot = { entries: number[]; notes: number[] };

export type CagesGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  cages: Cage[];
  solution: number[];
  /** The player's numbers; one-cell cages are filled in from the start. */
  entries: number[];
  /** Pencil marks as bitmasks (bit d = number d). */
  notes: number[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: CagesSnapshot[];
};

export type CagesSettings = {
  difficulty: Difficulty;
  sound: boolean;
  showConflicts: boolean;
};

export type SavedCages = {
  version: 1;
  settings: CagesSettings;
  game?: CagesGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<CagesGameState>;
};
