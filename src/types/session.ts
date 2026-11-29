import type { PuzzleImage, PuzzleState } from "./puzzle";
import type { SavedDaily } from "../lib/daily";
export type Difficulty = "easy" | "medium" | "hard";
export type SavedGame = {
  selected: string;
  size: number;
  numbers: boolean;
  difficulty: Difficulty;
  sound: boolean;
  puzzle: PuzzleState;
  /** Today's puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<PuzzleState>;
};
export type SavedSession = {
  images: PuzzleImage[];
  game?: SavedGame;
  daily?: SavedDaily<PuzzleState>;
  /** The raw save, so the daily puzzle can be saved beside free play. */
  raw?: unknown;
};
export type SlidePuzzleProps = {
  saved: SavedSession;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
};
