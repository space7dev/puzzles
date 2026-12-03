import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type DotsGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  /** The two dots of each pair, as cell indexes (row by row). */
  pairs: [number, number][];
  /** The one answer: a path per pair, from its first dot to its second. */
  solution: number[][];
  /** The player's line for each pair, starting at one of its dots ([] when not drawn). */
  paths: number[][];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: number[][][];
};

export type DotsSettings = { difficulty: Difficulty; sound: boolean };

export type SavedDots = {
  version: 1;
  settings: DotsSettings;
  game?: DotsGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<DotsGameState>;
};
