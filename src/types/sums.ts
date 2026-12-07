import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type SumsSnapshot = { entries: number[]; notes: number[] };

export type SumsGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  /** Which squares take digits (the rest hold clues or nothing). */
  white: boolean[];
  /** Each run's clue, in the order runsOf lists the runs. */
  sums: number[];
  /** The one answer; 0 on squares that aren't white. */
  solution: number[];
  /** The player's digits; 0 where empty. */
  entries: number[];
  /** Pencil marks as bitmasks (bit d = digit d). */
  notes: number[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: SumsSnapshot[];
};

export type SumsSettings = {
  difficulty: Difficulty;
  sound: boolean;
  /** Show the digit sets that make the selected square's sums. */
  combos: boolean;
};

export type SavedSums = {
  version: 1;
  settings: SumsSettings;
  game?: SumsGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<SumsGameState>;
};
