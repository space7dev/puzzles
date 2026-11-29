import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

export type WordsGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  themeId: string;
  themeName: string;
  letters: string[];
  words: { word: string; cells: number[] }[];
  /** Indexes into `words`, in the order they were found. */
  found: number[];
  /** First letters revealed by hints. */
  hinted: number[];
  hints: number;
  moves: number;
  elapsed: number;
  status: "playing" | "solved";
};

export type WordsSettings = {
  difficulty: Difficulty;
  sound: boolean;
  /** A theme id, or "any" to pick one at random. */
  theme: string;
};

export type SavedWords = {
  version: 1;
  settings: WordsSettings;
  game?: WordsGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<WordsGameState>;
};
