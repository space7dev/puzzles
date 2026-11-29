import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type PipesGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  /** Connection masks in the generated (solved) orientation. */
  pipes: number[];
  /** Current clockwise quarter turns per cell, 0–3. */
  rotations: number[];
  locked: boolean[];
  source: number;
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  /** Undo steps: which cell turned, and by how much (+1 or -1). */
  history: { cell: number; turn: number }[];
};

export type PipesSettings = { difficulty: Difficulty; sound: boolean };

export type SavedPipes = {
  version: 1;
  settings: PipesSettings;
  game?: PipesGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<PipesGameState>;
};
