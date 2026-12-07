import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

/** What the player has put on a square: nothing, a lamp, or a dot (sure there's no lamp). */
export type LightMark = 0 | 1 | 2;

export type LightGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  /** Each square row by row: -1 white, -2 a wall, 0 to 4 a wall with that number. */
  board: number[];
  /** The one answer: the lamp squares, in order. */
  solution: number[];
  /** The player's marks on each square (always 0 on walls). */
  marks: LightMark[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: LightMark[][];
};

export type LightSettings = { difficulty: Difficulty; sound: boolean };

export type SavedLight = {
  version: 1;
  settings: LightSettings;
  game?: LightGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<LightGameState>;
};
