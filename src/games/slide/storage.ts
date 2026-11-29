import { loadRecord } from "../../lib/storage";
import { parseDaily } from "../../lib/daily";
import { picturesFrom } from "../../lib/pictures";
import type { Difficulty, SavedGame, SavedSession } from "../../types/session";
import type { PuzzleImage, PuzzleState } from "../../types/puzzle";

export const SLIDE_SAVE_KEY = "game:slide";
/** Saves made before the app became a collection used this key. */
const LEGACY_SAVE_KEY = "game";

/** The daily puzzle: a sample picture, 4×4, medium shuffle. */
export const SLIDE_DAILY = { size: 4, difficulty: "medium" } as const;

const difficultyNames = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;
/** Stats per grid size and shuffle difficulty. */
export const slideVariant = (size: number, difficulty: Difficulty) => ({
  variant: `${size}-${difficulty}`,
  label: `${size}×${size} · ${difficultyNames[difficulty]}`,
  rank: size * 3 + ["easy", "medium", "hard"].indexOf(difficulty),
});

export function isValidPuzzle(value: unknown, size: number): value is PuzzleState {
  const puzzle = value as PuzzleState | undefined;
  const tiles = puzzle?.tiles;
  return Boolean(
    puzzle &&
      Array.isArray(tiles) &&
      tiles.length === size * size &&
      new Set(tiles).size === tiles.length &&
      tiles.every(
        (tile) => Number.isInteger(tile) && tile >= 0 && tile < tiles.length,
      ) &&
      ["ready", "playing", "solved"].includes(puzzle.status) &&
      Number.isFinite(puzzle.moves) &&
      Number.isFinite(puzzle.elapsed) &&
      (puzzle.seed === undefined || Number.isInteger(puzzle.seed)) &&
      Array.isArray(puzzle.history) &&
      puzzle.history.every(
        (step) => Array.isArray(step) && step.length === tiles.length,
      ),
  );
}

export function isValidSlideGame(
  game: unknown,
  images: PuzzleImage[],
): game is SavedGame {
  const saved = game as SavedGame | undefined;
  const size = saved?.size ?? 0;
  const tiles = saved?.puzzle?.tiles;
  return Boolean(
    saved &&
      [3, 4, 5, 6].includes(size) &&
      images.some((image) => image.id === saved.selected) &&
      ["easy", "medium", "hard"].includes(saved.difficulty) &&
      isValidPuzzle(saved.puzzle, size) &&
      Array.isArray(tiles) &&
      tiles.length === size * size &&
      new Set(tiles).size === tiles.length &&
      tiles.every(
        (tile) => Number.isInteger(tile) && tile >= 0 && tile < tiles.length,
      ) &&
      ["ready", "playing", "solved"].includes(saved.puzzle.status) &&
      Number.isFinite(saved.puzzle.moves) &&
      Number.isFinite(saved.puzzle.elapsed) &&
      Array.isArray(saved.puzzle.history) &&
      saved.puzzle.history.every(
        (step) => Array.isArray(step) && step.length === tiles.length,
      ),
  );
}

export async function loadSlideSession(): Promise<SavedSession> {
  const [savedImages, savedGame, legacyGame] = await Promise.all([
    loadRecord("images"),
    loadRecord(SLIDE_SAVE_KEY),
    loadRecord(LEGACY_SAVE_KEY),
  ]);
  const usable = picturesFrom(savedImages);
  const game = savedGame ?? legacyGame;
  return {
    images: usable,
    game: isValidSlideGame(game, usable) ? game : undefined,
    daily: parseDaily((savedGame as SavedGame | undefined)?.daily, (puzzle) =>
      isValidPuzzle(puzzle, SLIDE_DAILY.size) ? puzzle : undefined,
    ),
    raw: savedGame ?? legacyGame,
  };
}
