import { generateWordSearch } from "./logic";
import type { Difficulty } from "../../types/session";
import type { WordsGameState } from "../../types/words";

/** Pure state transitions for Word Search; the React hook wraps these. */

export function newWordSearch(difficulty: Difficulty, theme: string, seed: number): WordsGameState {
  const puzzle = generateWordSearch(difficulty, theme === "any" ? null : theme, seed);
  return {
    difficulty,
    size: puzzle.size,
    seed,
    themeId: puzzle.theme.id,
    themeName: puzzle.theme.name,
    letters: puzzle.letters,
    words: puzzle.words,
    found: [],
    hinted: [],
    hints: 0,
    moves: 0,
    elapsed: 0,
    status: "playing",
  };
}

const sameCells = (a: number[], b: number[]) =>
  a.length === b.length && a.every((cell, i) => cell === b[i]);

/** The unfound word exactly covered by a selection (either direction), or -1. */
export function matchSelection(game: WordsGameState, cells: number[]): number {
  if (cells.length < 2) return -1;
  const reversed = [...cells].reverse();
  return game.words.findIndex(
    (word, index) =>
      !game.found.includes(index) &&
      (sameCells(word.cells, cells) || sameCells(word.cells, reversed)),
  );
}

export function select(game: WordsGameState, cells: number[]): WordsGameState {
  if (game.status !== "playing") return game;
  const index = matchSelection(game, cells);
  if (index < 0) return game;
  const found = [...game.found, index];
  return {
    ...game,
    found,
    moves: game.moves + 1,
    status: found.length === game.words.length ? "solved" : "playing",
  };
}

/** Reveals the first letter of the first unfound word without a hint yet. */
export function hint(game: WordsGameState): WordsGameState {
  if (game.status !== "playing") return game;
  const word = game.words.find(
    (w, index) => !game.found.includes(index) && !game.hinted.includes(w.cells[0]),
  );
  if (!word) return game;
  return { ...game, hinted: [...game.hinted, word.cells[0]], hints: game.hints + 1 };
}

export const tick = (game: WordsGameState): WordsGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
