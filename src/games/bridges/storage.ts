import { parseDaily } from "../../lib/daily";
import { BRIDGES_LEVELS, MAX_BRIDGES, isFullSolution, linksOf, noCrossings } from "./logic";
import type { Difficulty } from "../../types/session";
import type { BridgesGameState, BridgesIsland, BridgesSettings, SavedBridges } from "../../types/bridges";

export const BRIDGES_SAVE_KEY = "game:bridges";
export const defaultBridgesSettings: BridgesSettings = { difficulty: "easy", sound: false };

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Islands on distinct squares in reading order, each needing 1 to 8 bridges. */
function areValidIslands(islands: unknown, n: number, [fewest, most]: [number, number]): islands is BridgesIsland[] {
  if (!Array.isArray(islands) || islands.length < fewest || islands.length > most) return false;
  return islands.every(
    (island, i) =>
      island &&
      Number.isInteger(island.cell) &&
      island.cell >= 0 &&
      island.cell < n * n &&
      (i === 0 || island.cell > islands[i - 1].cell) &&
      Number.isInteger(island.count) &&
      island.count >= 1 &&
      island.count <= 4 * MAX_BRIDGES,
  );
}

/** One count per link, 0 to 2, with no two bridges crossing. */
export function areValidBridges(bridges: unknown, islands: BridgesIsland[], n: number): bridges is number[] {
  const links = linksOf(islands, n);
  return (
    Array.isArray(bridges) &&
    bridges.length === links.length &&
    bridges.every((value) => Number.isInteger(value) && value >= 0 && value <= MAX_BRIDGES) &&
    noCrossings(links, bridges)
  );
}

/** Checks every field, so a damaged save can't break the board. */
export function parseBridgesGame(value: unknown): BridgesGameState | undefined {
  const game = value as BridgesGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const { size: n, islands: range } = BRIDGES_LEVELS[game.difficulty];
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    !areValidIslands(game.islands, n, range) ||
    !Array.isArray(game.solution) ||
    !isFullSolution(game.islands, n, game.solution) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  // Damaged bridges or undo steps are dropped rather than losing the puzzle.
  const valid = areValidBridges(game.bridges, game.islands, n);
  const bridges = valid ? game.bridges : game.solution.map(() => 0);
  const solved = valid && bridges.every((v, i) => v === game.solution[i]);
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    islands: game.islands.map(({ cell, count }) => ({ cell, count })),
    solution: game.solution,
    bridges,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: solved ? "solved" : "playing",
    history: game.history.every((step) => areValidBridges(step, game.islands, n)) ? game.history : [],
  };
}

export function parseSavedBridges(value: unknown): SavedBridges {
  const saved = value as Partial<SavedBridges> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultBridgesSettings } };
  const settings = (saved.settings ?? {}) as Partial<BridgesSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultBridgesSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultBridgesSettings.sound,
    },
    game: parseBridgesGame(saved.game),
    daily: parseDaily(saved.daily, parseBridgesGame),
  };
}
