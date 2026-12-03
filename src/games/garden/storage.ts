import { GARDEN_LEVELS, isValidGarden } from "./logic";
import { parseDaily } from "../../lib/daily";
import type { Difficulty } from "../../types/session";
import type { GardenGameState, GardenMark, GardenSettings, SavedGarden } from "../../types/garden";

export const GARDEN_SAVE_KEY = "game:garden";

export const defaultGardenSettings: GardenSettings = {
  difficulty: "easy",
  sound: false,
  showBlocked: false,
};

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isMarks = (value: unknown, length: number): value is GardenMark[] =>
  Array.isArray(value) && value.length === length && value.every((m) => m === 0 || m === 1 || m === 2);

/** Every bed must be one connected piece. */
function bedsConnected(beds: number[], n: number): boolean {
  for (let bed = 0; bed < n; bed++) {
    const members = beds.flatMap((b, i) => (b === bed ? [i] : []));
    if (!members.length) return false;
    const seen = new Set([members[0]]);
    for (const cell of seen) {
      const r = Math.floor(cell / n);
      const c = cell % n;
      for (const next of [r > 0 ? cell - n : -1, r < n - 1 ? cell + n : -1, c > 0 ? cell - 1 : -1, c < n - 1 ? cell + 1 : -1])
        if (next >= 0 && beds[next] === bed) seen.add(next);
    }
    if (seen.size !== members.length) return false;
  }
  return true;
}

/** Checks every field, so a damaged save can't break the board. */
export function parseGardenGame(value: unknown): GardenGameState | undefined {
  const game = value as GardenGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const n = GARDEN_LEVELS[game.difficulty].size;
  const cells = n * n;
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    !Array.isArray(game.beds) ||
    game.beds.length !== cells ||
    !game.beds.every((bed) => Number.isInteger(bed) && bed >= 0 && bed < n) ||
    !bedsConnected(game.beds, n) ||
    !Array.isArray(game.solution) ||
    !game.solution.every((cell, row) => Number.isInteger(cell) && Math.floor(cell / n) === row) ||
    !isValidGarden(game.solution, game.beds, n) ||
    !isMarks(game.marks, cells) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    beds: game.beds,
    solution: game.solution,
    marks: game.marks,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: game.status,
    // A damaged undo history is dropped rather than discarding the game.
    history: game.history.every((step) => isMarks(step, cells)) ? game.history : [],
  };
}

export function parseSavedGarden(value: unknown): SavedGarden {
  const saved = value as Partial<SavedGarden> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultGardenSettings } };
  const settings = (saved.settings ?? {}) as Partial<GardenSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultGardenSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultGardenSettings.sound,
      showBlocked: typeof settings.showBlocked === "boolean" ? settings.showBlocked : defaultGardenSettings.showBlocked,
    },
    game: parseGardenGame(saved.game),
    daily: parseDaily(saved.daily, parseGardenGame),
  };
}
