import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type NonogramSource = "random" | "picture";

/** Player marks per cell: 0 unknown, 1 filled, 2 crossed out. */
export type Mark = 0 | 1 | 2;

export type NonogramGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  source: NonogramSource;
  pictureId: string | null;
  pictureName: string | null;
  solution: boolean[];
  /** Cells shown from the start (locked) so the puzzle needs no guessing. */
  givens: number[];
  marks: Mark[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: Mark[][];
};

export type NonogramSettings = {
  difficulty: Difficulty;
  sound: boolean;
  source: NonogramSource;
  pictureId: string | null;
  /** Big squares that pan, offered when the whole board would be too small to tap. */
  zoom: boolean;
};

export type SavedNonogram = {
  version: 1;
  settings: NonogramSettings;
  game?: NonogramGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<NonogramGameState>;
};
