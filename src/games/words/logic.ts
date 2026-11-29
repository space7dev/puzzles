import { createRng, shuffled } from "../../lib/rng";
import { wordThemes, type WordTheme } from "./themes";
import type { Difficulty } from "../../types/session";

/** [row step, column step] for the 8 straight directions. */
export type Direction = readonly [number, number];
export const EAST: Direction = [0, 1];
export const SOUTH: Direction = [1, 0];
export const SOUTH_EAST: Direction = [1, 1];
export const NORTH_EAST: Direction = [-1, 1];
export const ALL_DIRECTIONS: readonly Direction[] = [
  EAST, SOUTH, SOUTH_EAST, NORTH_EAST, [0, -1], [-1, 0], [-1, -1], [1, -1],
];

export type WordsLevel = { size: number; count: number; directions: readonly Direction[] };
export const WORDS_LEVELS: Record<Difficulty, WordsLevel> = {
  easy: { size: 8, count: 6, directions: [EAST, SOUTH] },
  medium: { size: 11, count: 9, directions: [EAST, SOUTH, SOUTH_EAST, NORTH_EAST] },
  hard: { size: 14, count: 12, directions: ALL_DIRECTIONS },
};

export type PlacedWord = { word: string; cells: number[] };
export type WordSearch = {
  size: number;
  letters: string[];
  words: PlacedWord[];
  theme: WordTheme;
};

/**
 * Letter runs that must never appear by accident in the filler, read in
 * any direction. Kept short on purpose: it only has to catch the obvious.
 */
const BLOCKED = ["FUCK", "SHIT", "CUNT", "DICK", "COCK", "PISS", "TWAT", "SLUT", "WHORE", "BITCH", "FAG", "ARSE"];

/** Cells for a line of `length` from `start` in `direction`, or null if it leaves the grid. */
export function lineCells(start: number, direction: Direction, length: number, size: number): number[] | null {
  const [dr, dc] = direction;
  const row = Math.floor(start / size);
  const col = start % size;
  const endRow = row + dr * (length - 1);
  const endCol = col + dc * (length - 1);
  if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) return null;
  return Array.from({ length }, (_, i) => (row + dr * i) * size + col + dc * i);
}

/**
 * Snaps a drag from `start` toward `target` to the nearest of the 8
 * straight directions, returning the covered cells (at least the start).
 */
export function snapSelection(start: number, target: number, size: number): number[] {
  const dy = Math.floor(target / size) - Math.floor(start / size);
  const dx = (target % size) - (start % size);
  if (!dy && !dx) return [start];
  const angle = Math.atan2(dy, dx);
  const octant = Math.round(angle / (Math.PI / 4));
  const dr = Math.round(Math.sin((octant * Math.PI) / 4));
  const dc = Math.round(Math.cos((octant * Math.PI) / 4));
  let length = Math.max(Math.abs(dr ? dy : 0), Math.abs(dc ? dx : 0)) + 1;
  for (; length > 1; length--) {
    const cells = lineCells(start, [dr, dc], length, size);
    if (cells) return cells;
  }
  return [start];
}

/** Every straight line through the grid (rows, columns, both diagonals). */
function allLines(size: number): number[][] {
  const lines: number[][] = [];
  for (const direction of [EAST, SOUTH, SOUTH_EAST, NORTH_EAST]) {
    for (let start = 0; start < size * size; start++) {
      const [dr, dc] = direction;
      const prevRow = Math.floor(start / size) - dr;
      const prevCol = (start % size) - dc;
      // Only start where the line can't extend backwards.
      if (prevRow >= 0 && prevRow < size && prevCol >= 0 && prevCol < size) continue;
      const cells: number[] = [];
      for (let r = Math.floor(start / size), c = start % size; r >= 0 && r < size && c >= 0 && c < size; r += dr, c += dc)
        cells.push(r * size + c);
      if (cells.length > 1) lines.push(cells);
    }
  }
  return lines;
}

/** How many distinct places a word can be read (forwards or backwards). */
export function occurrences(letters: string[], size: number, word: string): number {
  const seen = new Set<string>();
  for (const line of allLines(size)) {
    const text = line.map((cell) => letters[cell]).join("");
    for (const candidate of [word, [...word].reverse().join("")]) {
      for (let i = text.indexOf(candidate); i >= 0; i = text.indexOf(candidate, i + 1))
        seen.add([...line.slice(i, i + word.length)].sort((a, b) => a - b).join(","));
    }
  }
  return seen.size;
}

function containsBlocked(letters: string[], size: number): boolean {
  return allLines(size).some((line) => {
    const text = line.map((cell) => letters[cell]).join("");
    const reversed = [...text].reverse().join("");
    return BLOCKED.some((bad) => text.includes(bad) || reversed.includes(bad));
  });
}

const reverse = (text: string) => [...text].reverse().join("");
const overlaps = (a: string, b: string) =>
  a.includes(b) || b.includes(a) || a.includes(reverse(b)) || b.includes(reverse(a));

export const themeById = (id: string) => wordThemes.find((theme) => theme.id === id);

/**
 * Places theme words (sharing letters where they cross), then fills the
 * rest with letters drawn mostly from the words themselves, so the filler
 * blends in. Every word appears exactly once, and the filler never spells
 * a blocked word. Deterministic for a seed.
 */
export function generateWordSearch(difficulty: Difficulty, themeId: string | null, seed: number): WordSearch {
  const rng = createRng(seed);
  const { size, count, directions } = WORDS_LEVELS[difficulty];
  const theme = (themeId && themeById(themeId)) || wordThemes[Math.floor(rng() * wordThemes.length)];
  const pool = theme.words.filter((word) => word.length <= size);

  for (let attempt = 0; ; attempt++) {
    const letters: string[] = Array(size * size).fill("");
    const words: PlacedWord[] = [];
    // Longer words first: they are the hardest to fit.
    const chosen = shuffled(pool, rng).sort((a, b) => b.length - a.length);
    for (const word of chosen) {
      if (words.length === count) break;
      // A word inside another (RAIN in RAINBOW) could never be unique.
      if (words.some((w) => overlaps(w.word, word))) continue;
      for (let tries = 0; tries < 150; tries++) {
        const direction = directions[Math.floor(rng() * directions.length)];
        const cells = lineCells(Math.floor(rng() * size * size), direction, word.length, size);
        if (!cells || !cells.every((cell, i) => !letters[cell] || letters[cell] === word[i])) continue;
        cells.forEach((cell, i) => (letters[cell] = word[i]));
        words.push({ word, cells });
        break;
      }
    }
    if (words.length < count && attempt < 30) continue;

    const source = words.map((w) => w.word).join("");
    const alphabet = "ABCDEFGHIJKLMNOPRSTUVWY";
    for (let fill = 0; fill < 40; fill++) {
      const filled = letters.map((letter) =>
        letter ||
        (rng() < 0.7
          ? source[Math.floor(rng() * source.length)]
          : alphabet[Math.floor(rng() * alphabet.length)]),
      );
      if (
        !containsBlocked(filled, size) &&
        words.every((w) => occurrences(filled, size, w.word) === 1)
      )
        return {
          size,
          letters: filled,
          words: words.sort((a, b) => a.word.localeCompare(b.word)),
          theme,
        };
    }
  }
}
