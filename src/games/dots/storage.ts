import { parseDaily } from "../../lib/daily";
import { DOTS_LEVELS, adjacent, isFullSolution } from "./logic";
import type { Difficulty } from "../../types/session";
import type { DotsGameState, DotsSettings, SavedDots } from "../../types/dots";

export const DOTS_SAVE_KEY = "game:dots";
export const defaultDotsSettings: DotsSettings = { difficulty: "easy", sound: false };

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * True when every line could have been drawn: each starts at one of its
 * pair's dots, steps between neighbouring squares, never crosses another
 * pair's dot or line, and reaches its partner dot only at its end.
 */
export function areValidLines(pairs: [number, number][], paths: unknown, n: number): paths is number[][] {
  if (!Array.isArray(paths) || paths.length !== pairs.length) return false;
  const dot = new Map<number, number>();
  pairs.forEach(([a, b], pair) => {
    dot.set(a, pair);
    dot.set(b, pair);
  });
  const used = new Set<number>();
  return paths.every((path, pair) => {
    if (!Array.isArray(path)) return false;
    if (!path.length) return true;
    const [a, b] = pairs[pair];
    if (path.length < 2 || (path[0] !== a && path[0] !== b)) return false;
    return path.every((cell, i) => {
      if (!Number.isInteger(cell) || cell < 0 || cell >= n * n || used.has(cell)) return false;
      if (i && !adjacent(path[i - 1], cell, n)) return false;
      const owner = dot.get(cell);
      if (owner !== undefined && (owner !== pair || (i > 0 && i < path.length - 1))) return false;
      used.add(cell);
      return true;
    });
  });
}

/** Checks every field, so a damaged save can't break the board. */
export function parseDotsGame(value: unknown): DotsGameState | undefined {
  const game = value as DotsGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const { size: n, pairs: [fewest, most] } = DOTS_LEVELS[game.difficulty];
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    !Array.isArray(game.pairs) ||
    game.pairs.length < fewest ||
    game.pairs.length > most ||
    !game.pairs.every((pair) => Array.isArray(pair) && pair.length === 2) ||
    !Array.isArray(game.solution) ||
    !isFullSolution(game.pairs, game.solution, n) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  // Damaged lines or undo steps are dropped rather than losing the puzzle.
  const empty = game.pairs.map(() => []);
  const paths = areValidLines(game.pairs, game.paths, n) ? game.paths : empty;
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    pairs: game.pairs,
    solution: game.solution,
    paths,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: paths === empty ? "playing" : game.status,
    history: game.history.every((step) => areValidLines(game.pairs, step, n)) ? game.history : [],
  };
}

export function parseSavedDots(value: unknown): SavedDots {
  const saved = value as Partial<SavedDots> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultDotsSettings } };
  const settings = (saved.settings ?? {}) as Partial<DotsSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultDotsSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultDotsSettings.sound,
    },
    game: parseDotsGame(saved.game),
    daily: parseDaily(saved.daily, parseDotsGame),
  };
}
