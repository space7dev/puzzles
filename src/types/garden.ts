import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

/** Player marks per cell: 0 empty, 1 crossed out, 2 flower. */
export type GardenMark = 0 | 1 | 2;

export type GardenGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  /** Garden bed (0..size-1) of every cell, row by row. */
  beds: number[];
  /** The flower's cell in each row (the one solution). */
  solution: number[];
  marks: GardenMark[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: GardenMark[][];
};

export type GardenSettings = {
  difficulty: Difficulty;
  sound: boolean;
  /** Shade cells that a planted flower already rules out. */
  showBlocked: boolean;
};

export type SavedGarden = {
  version: 1;
  settings: GardenSettings;
  game?: GardenGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<GardenGameState>;
};
