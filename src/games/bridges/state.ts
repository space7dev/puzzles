import { MAX_BRIDGES, bridgeCounts, colOf, crossingsOf, generateBridges, linksOf, rowOf, type Link } from "./logic";
import type { Difficulty } from "../../types/session";
import type { BridgesGameState } from "../../types/bridges";

/** Pure state transitions for Number Bridges; the React hook wraps these. */

export const HISTORY_LIMIT = 200;

export function newBridges(difficulty: Difficulty, seed: number): BridgesGameState {
  const { size, islands, solution } = generateBridges(difficulty, seed);
  return {
    difficulty,
    size,
    seed,
    islands,
    solution,
    bridges: solution.map(() => 0),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

export const linksFor = (game: BridgesGameState) => linksOf(game.islands, game.size);

/** Bridges at each island so far. */
export const placedAt = (game: BridgesGameState, links = linksFor(game), bridges = game.bridges) =>
  bridgeCounts(game.islands.length, links, bridges);

/** Islands with exactly their number of bridges. */
export const doneCount = (game: BridgesGameState, links = linksFor(game)) => {
  const placed = placedAt(game, links);
  return game.islands.filter((island, i) => placed[i] === island.count).length;
};

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** The one answer is the only arrangement that works, so matching it is solving it. */
const isSolved = (game: BridgesGameState, bridges: number[]) => same(bridges, game.solution);

/** Applies new bridges as one undoable step. */
function commit(game: BridgesGameState, bridges: number[], extra: Partial<BridgesGameState> = {}): BridgesGameState {
  if (same(bridges, game.bridges) && !extra.hints) return game;
  return {
    ...game,
    ...extra,
    bridges,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), game.bridges],
    status: isSolved(game, bridges) ? "solved" : "playing",
  };
}

/** True when a bridge on this link would cross one that's already built. */
export function isBlocked(game: BridgesGameState, link: number, links = linksFor(game)): boolean {
  return crossingsOf(links)[link].some((other) => game.bridges[other] > 0);
}

/**
 * One more bridge on a link: none → one → two → none again. A link that
 * would cross a bridge already built stays empty.
 */
export function cycleLink(game: BridgesGameState, link: number, links = linksFor(game)): BridgesGameState {
  if (game.status !== "playing" || link < 0 || link >= links.length) return game;
  const next = (game.bridges[link] + 1) % (MAX_BRIDGES + 1);
  if (next > 0 && isBlocked(game, link, links)) return game;
  return commit(game, game.bridges.map((value, i) => (i === link ? next : value)));
}

/** Removes every bridge at one island. */
export function clearIsland(game: BridgesGameState, island: number, links = linksFor(game)): BridgesGameState {
  if (game.status !== "playing") return game;
  return commit(
    game,
    game.bridges.map((value, i) => (links[i].a === island || links[i].b === island ? 0 : value)),
  );
}

export function clearAll(game: BridgesGameState): BridgesGameState {
  if (game.status !== "playing" || game.bridges.every((value) => !value)) return game;
  return commit(game, game.bridges.map(() => 0));
}

export function undo(game: BridgesGameState): BridgesGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  return {
    ...game,
    bridges: game.history[game.history.length - 1],
    history: game.history.slice(0, -1),
    moves: game.moves + 1,
  };
}

/**
 * The link a hint fixes: a wrong bridge first (more than the answer has),
 * then a missing one, doubles before singles.
 */
export function hintFor(game: BridgesGameState): number {
  if (game.status !== "playing") return -1;
  const { bridges, solution } = game;
  const extra = bridges.findIndex((value, i) => value > solution[i]);
  if (extra >= 0) return extra;
  let best = -1;
  bridges.forEach((value, i) => {
    if (value < solution[i] && (best < 0 || solution[i] > solution[best])) best = i;
  });
  return best;
}

/** Sets one link to the answer, removing any wrong bridges it would cross. */
export function applyHint(game: BridgesGameState, links = linksFor(game)): BridgesGameState {
  const link = hintFor(game);
  if (link < 0) return game;
  const crossing = new Set(crossingsOf(links)[link]);
  const bridges = game.bridges.map((value, i) =>
    i === link ? game.solution[link] : game.solution[link] && crossing.has(i) ? 0 : value,
  );
  return commit(game, bridges, { hints: game.hints + 1 });
}

/** The link leaving an island in a direction, or -1. */
export function linkToward(links: readonly Link[], island: number, dr: number, dc: number): number {
  return links.findIndex(
    ({ a, b, horizontal }) =>
      horizontal === (dr === 0) && ((a === island && dr + dc > 0) || (b === island && dr + dc < 0)),
  );
}

/**
 * The island to move to from the keyboard: the nearest one in that
 * direction, favouring ones straight ahead.
 */
export function islandToward(game: BridgesGameState, from: number, dr: number, dc: number): number {
  const n = game.size;
  const [r0, c0] = [rowOf(game.islands[from].cell, n), colOf(game.islands[from].cell, n)];
  let best = -1;
  let bestScore = Infinity;
  game.islands.forEach(({ cell }, i) => {
    const ahead = (rowOf(cell, n) - r0) * dr + (colOf(cell, n) - c0) * dc;
    if (ahead <= 0) return;
    const aside = Math.abs(dr ? colOf(cell, n) - c0 : rowOf(cell, n) - r0);
    const score = ahead + 2 * aside;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

export const tick = (game: BridgesGameState): BridgesGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
