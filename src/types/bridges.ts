import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

/** An island: its square (row by row) and how many bridges it needs. */
export type BridgesIsland = { cell: number; count: number };

export type BridgesGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  /** Sorted by square. */
  islands: BridgesIsland[];
  /** The one answer: bridges on each link (see linksOf), 0 to 2. */
  solution: number[];
  /** The player's bridges on each link. */
  bridges: number[];
  moves: number;
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
  history: number[][];
};

export type BridgesSettings = { difficulty: Difficulty; sound: boolean };

export type SavedBridges = {
  version: 1;
  settings: BridgesSettings;
  game?: BridgesGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<BridgesGameState>;
};
