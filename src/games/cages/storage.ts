import { CAGES_LEVELS, linesOf, meetsTarget, neighbors } from "./logic";
import { parseDaily } from "../../lib/daily";
import type { Difficulty } from "../../types/session";
import type { Cage, CageOp, CagesGameState, CagesSettings, CagesSnapshot, SavedCages } from "../../types/cages";

export const CAGES_SAVE_KEY = "game:cages";

export const defaultCagesSettings: CagesSettings = {
  difficulty: "easy",
  sound: false,
  showConflicts: true,
};

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const ops: readonly CageOp[] = ["+", "-", "×", "÷", "="];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isGrid = (value: unknown, length: number, max: number): value is number[] =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((n) => Number.isInteger(n) && n >= 0 && n <= max);

/** The cages must cover the grid exactly once, be connected, and fit the solution. */
function validCages(value: unknown, n: number, solution: number[]): value is Cage[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<number>();
  for (const cage of value as Cage[]) {
    if (!cage || !ops.includes(cage.op) || !isCount(cage.target) || !Array.isArray(cage.cells)) return false;
    if (!cage.cells.length || (cage.op === "=") !== (cage.cells.length === 1)) return false;
    if ((cage.op === "-" || cage.op === "÷") && cage.cells.length !== 2) return false;
    for (const cell of cage.cells) {
      if (!Number.isInteger(cell) || cell < 0 || cell >= n * n || seen.has(cell)) return false;
      seen.add(cell);
    }
    // Connected: every cell reachable from the first through the cage.
    const reached = new Set([cage.cells[0]]);
    for (const cell of reached)
      for (const next of neighbors(cell, n)) if (cage.cells.includes(next)) reached.add(next);
    if (reached.size !== cage.cells.length) return false;
    if (!meetsTarget(cage.op, cage.target, cage.cells.map((cell) => solution[cell]))) return false;
  }
  return seen.size === n * n;
}

const isLatin = (grid: number[], n: number) =>
  linesOf(n).every((line) => new Set(line.map((cell) => grid[cell])).size === n && line.every((c) => grid[c] >= 1));

/** Checks every field, so a damaged save can't break the board. */
export function parseCagesGame(value: unknown): CagesGameState | undefined {
  const game = value as CagesGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const n = CAGES_LEVELS[game.difficulty].size;
  const cells = n * n;
  const max = (1 << (n + 1)) - 1;
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    !isGrid(game.solution, cells, n) ||
    !isLatin(game.solution, n) ||
    !validCages(game.cages, n, game.solution) ||
    !isGrid(game.entries, cells, n) ||
    !isGrid(game.notes, cells, max) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history) ||
    // Given numbers can't be edited, so they must be in place.
    !game.cages.every((cage) => cage.op !== "=" || game.entries[cage.cells[0]] === cage.target)
  )
    return undefined;
  const isSnapshot = (step: unknown): step is CagesSnapshot =>
    isGrid((step as CagesSnapshot)?.entries, cells, n) && isGrid((step as CagesSnapshot)?.notes, cells, max);
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    cages: game.cages.map((cage) => ({ cells: [...cage.cells], op: cage.op, target: cage.target })),
    solution: game.solution,
    entries: game.entries,
    notes: game.notes,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: game.status,
    // A damaged undo history is dropped rather than discarding the game.
    history: game.history.every(isSnapshot) ? game.history : [],
  };
}

export function parseSavedCages(value: unknown): SavedCages {
  const saved = value as Partial<SavedCages> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultCagesSettings } };
  const settings = (saved.settings ?? {}) as Partial<CagesSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultCagesSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultCagesSettings.sound,
      showConflicts:
        typeof settings.showConflicts === "boolean" ? settings.showConflicts : defaultCagesSettings.showConflicts,
    },
    game: parseCagesGame(saved.game),
    daily: parseDaily(saved.daily, parseCagesGame),
  };
}
