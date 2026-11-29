import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type MinesStatus = "ready" | "playing" | "won" | "lost";

export type MinesGameState = {
  difficulty: Difficulty;
  size: number;
  mineCount: number;
  seed: number;
  /** null until the first tap, so the first tap is always safe. */
  mines: boolean[] | null;
  revealed: boolean[];
  flagged: boolean[];
  status: MinesStatus;
  /** The mine that ended the game, if lost. */
  exploded: number | null;
  /** The board just before the losing move, for "Undo mistake". */
  beforeLoss: { revealed: boolean[]; flagged: boolean[] } | null;
  elapsed: number;
  mistakes: number;
  moves: number;
};

export type MinesSettings = { difficulty: Difficulty; sound: boolean };

export type SavedMines = {
  version: 1;
  settings: MinesSettings;
  game?: MinesGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<MinesGameState>;
};
