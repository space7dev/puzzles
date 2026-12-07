import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BRIDGES_LEVELS,
  bridgeCounts,
  crossingsOf,
  generateBridges,
  growLayout,
  isConnected,
  isFullSolution,
  linksOf,
  noCrossings,
  solveBridges,
  type Island,
} from "./logic";
import {
  applyHint,
  clearAll,
  clearIsland,
  cycleLink,
  doneCount,
  hintFor,
  islandToward,
  linkToward,
  linksFor,
  newBridges,
  undo,
} from "./state";
import { areValidBridges, parseBridgesGame, parseSavedBridges } from "./storage";
import { createRng } from "../../lib/rng";
import type { BridgesGameState } from "../../types/bridges";

/** Independent brute force: every way to put 0–2 bridges on every link (stops at `limit`). */
function bruteForce(islands: Island[], n: number, limit = 1000): number {
  const links = linksOf(islands, n);
  const values = Array<number>(links.length).fill(0);
  let found = 0;
  const walk = (i: number) => {
    if (found >= limit) return;
    if (i === links.length) {
      const counts = bridgeCounts(islands.length, links, values);
      if (
        islands.every((island, k) => counts[k] === island.count) &&
        noCrossings(links, values) &&
        isConnected(islands.length, links, values)
      )
        found++;
      return;
    }
    for (let v = 0; v <= 2; v++) {
      values[i] = v;
      walk(i + 1);
    }
    values[i] = 0;
  };
  walk(0);
  return found;
}

/**
 *   0 . 1 . .      islands: 0 (2), 1 (3)
 *   . . . . .               2 (1), 3 (3), 4 (1)
 *   2 . 3 . 4
 */
const SMALL: Island[] = [
  { cell: 0, count: 2 },
  { cell: 2, count: 3 },
  { cell: 10, count: 1 },
  { cell: 12, count: 3 },
  { cell: 14, count: 1 },
];

test("links join islands that see each other along rows and columns", () => {
  const links = linksOf(SMALL, 5);
  const pairs = links.map(({ a, b, horizontal }) => `${a}-${b}${horizontal ? "h" : "v"}`);
  assert.deepEqual(pairs.sort(), ["0-1h", "0-2v", "1-3v", "2-3h", "3-4h"]);
  assert.deepEqual(links.find((l) => l.a === 0 && l.b === 2)!.cells, [5]);
  // Nothing crosses here; a vertical link through a horizontal one would.
  assert.ok(crossingsOf(links).every((list) => list.length === 0));
  // A plus on a 3×3 board: the up-down and left-right links cross in the middle.
  const plus: Island[] = [{ cell: 1, count: 1 }, { cell: 3, count: 1 }, { cell: 5, count: 1 }, { cell: 7, count: 1 }];
  const cross = linksOf(plus, 3);
  assert.equal(cross.length, 2);
  assert.deepEqual(crossingsOf(cross), [[1], [0]]);
});

test("the solver finds the one answer of a small board, and agrees with brute force", () => {
  const result = solveBridges(SMALL, 5, 10);
  assert.equal(result.solutions, bruteForce(SMALL, 5));
  for (const answer of result.found) assert.ok(isFullSolution(SMALL, 5, answer));
});

test("the solver's count matches brute force on random small boards", () => {
  const rng = createRng(11);
  let checked = 0;
  let several = 0;
  for (let i = 0; i < 400 && checked < 120; i++) {
    const layout = growLayout(5, 3 + Math.floor(rng() * 4), rng);
    const cells = layout.cells;
    const links = linksOf(cells.map((cell) => ({ cell })), 5);
    if (links.length > 9) continue;
    // Random numbers as well as real ones, so boards with none or many answers come up too.
    const real = bridgeCounts(cells.length, links, links.map(({ a, b }) => layout.bridges(cells[a], cells[b])));
    const counts = rng() < 0.5 ? real : real.map((c) => Math.max(1, Math.min(8, c + Math.floor(rng() * 3) - 1)));
    const islands = cells.map((cell, k) => ({ cell, count: counts[k] }));
    const expected = bruteForce(islands, 5);
    const result = solveBridges(islands, 5, 1000);
    assert.ok(result.complete);
    assert.equal(result.solutions, expected, JSON.stringify(islands));
    if (expected > 1) several++;
    checked++;
  }
  assert.ok(checked >= 100, `checked ${checked}`);
  assert.ok(several > 0, "some boards had more than one answer");
});

test("every level makes boards with one answer that needs no guessing", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    const { size: n, islands: [fewest, most] } = BRIDGES_LEVELS[level];
    for (let seed = 1; seed <= 15; seed++) {
      const puzzle = generateBridges(level, seed * 101);
      assert.equal(puzzle.size, n);
      assert.ok(puzzle.islands.length >= fewest && puzzle.islands.length <= most);
      assert.ok(isFullSolution(puzzle.islands, n, puzzle.solution));
      assert.ok(puzzle.islands.every(({ count }) => count >= 1 && count <= 8));
      // No two islands side by side.
      const cells = new Set(puzzle.islands.map(({ cell }) => cell));
      for (const { cell } of puzzle.islands) {
        if (cell % n < n - 1) assert.ok(!cells.has(cell + 1));
        assert.ok(!cells.has(cell + n));
      }
      const result = solveBridges(puzzle.islands, n, 2);
      assert.equal(result.solutions, 1);
      assert.equal(result.guessed, false);
      assert.deepEqual(result.found[0], puzzle.solution);
    }
    assert.deepEqual(generateBridges(level, 77), generateBridges(level, 77), "same seed, same board");
  }
});

/** A small game by hand, on the SMALL board. */
function smallGame(): BridgesGameState {
  const result = solveBridges(SMALL, 5, 2);
  return {
    difficulty: "easy",
    size: 5,
    seed: 1,
    islands: SMALL,
    solution: result.found[0],
    bridges: result.found[0].map(() => 0),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

test("bridges cycle none, one, two, none; undo steps back", () => {
  let game = smallGame();
  const links = linksFor(game);
  const link = links.findIndex((l) => l.a === 0 && l.b === 1);
  game = cycleLink(game, link);
  assert.equal(game.bridges[link], 1);
  game = cycleLink(game, link);
  assert.equal(game.bridges[link], 2);
  game = cycleLink(game, link);
  assert.equal(game.bridges[link], 0);
  assert.equal(game.moves, 3);
  game = undo(game);
  assert.equal(game.bridges[link], 2);
  game = clearAll(game);
  assert.ok(game.bridges.every((v) => v === 0));
  game = undo(game);
  assert.equal(game.bridges[link], 2);
  game = clearIsland(game, 1);
  assert.equal(game.bridges[link], 0);
});

test("a bridge can't cross another; a hint clears the way", () => {
  const plus: Island[] = [
    { cell: 1, count: 1 },
    { cell: 3, count: 1 },
    { cell: 5, count: 1 },
    { cell: 7, count: 1 },
  ];
  const links = linksOf(plus, 3);
  const vertical = links.findIndex((l) => !l.horizontal);
  const horizontal = 1 - vertical;
  // A made-up answer with just the left-right bridge.
  let game: BridgesGameState = {
    ...smallGame(),
    size: 3,
    islands: plus,
    solution: links.map((_, i) => (i === horizontal ? 1 : 0)),
    bridges: [0, 0],
  };
  game = cycleLink(game, vertical);
  assert.equal(game.bridges[vertical], 1);
  const blocked = cycleLink(game, horizontal);
  assert.equal(blocked, game, "crossing is refused");
  assert.equal(hintFor(game), vertical, "a wrong bridge is fixed first");
  game = applyHint(game);
  assert.equal(game.bridges[vertical], 0);
  assert.equal(hintFor(game), horizontal);
  game = applyHint(game);
  assert.equal(game.bridges[horizontal], 1);
  assert.equal(game.hints, 2);
});

test("building the answer solves it; islands count as done when full", () => {
  let game = smallGame();
  assert.equal(doneCount(game), 0);
  game.solution.forEach((value, link) => {
    for (let k = 0; k < value; k++) game = cycleLink(game, link);
  });
  assert.equal(game.status, "solved");
  assert.equal(doneCount(game), SMALL.length);
  assert.equal(cycleLink(game, 0), game, "nothing changes once solved");
});

test("keyboard moves find islands and links in each direction", () => {
  const game = smallGame();
  const links = linksFor(game);
  assert.equal(islandToward(game, 0, 0, 1), 1);
  assert.equal(islandToward(game, 0, 1, 0), 2);
  assert.equal(islandToward(game, 1, 0, -1), 0);
  assert.equal(islandToward(game, 4, 0, 1), -1);
  assert.equal(islandToward(game, 4, -1, 0), 1, "nearest island that way when none is straight ahead");
  const right = linkToward(links, 3, 0, 1);
  assert.deepEqual([links[right].a, links[right].b], [3, 4]);
  const up = linkToward(links, 3, -1, 0);
  assert.deepEqual([links[up].a, links[up].b], [1, 3]);
  assert.equal(linkToward(links, 4, 0, 1), -1);
});

test("saves are checked: damaged bridges are dropped, a damaged board is rejected", () => {
  const game = newBridges("easy", 5);
  const played = cycleLink(game, game.solution.findIndex((v) => v > 0));
  assert.deepEqual(parseBridgesGame(JSON.parse(JSON.stringify(played))), played);
  const crossed = { ...played, bridges: played.bridges.map(() => 2) };
  assert.equal(areValidBridges(crossed.bridges, played.islands, played.size), noCrossings(linksFor(played), crossed.bridges));
  const damaged = parseBridgesGame({ ...played, bridges: [9] });
  assert.ok(damaged && damaged.bridges.every((v) => v === 0) && damaged.status === "playing");
  assert.equal(parseBridgesGame({ ...played, solution: played.solution.map(() => 0) }), undefined);
  assert.equal(parseBridgesGame({ ...played, islands: [...played.islands].reverse() }), undefined);
  assert.equal(parseBridgesGame({ ...played, size: 9 }), undefined);
  const saved = parseSavedBridges({ version: 1, settings: { difficulty: "hard", sound: true }, game: played });
  assert.equal(saved.settings.difficulty, "hard");
  assert.deepEqual(saved.game, played);
  assert.deepEqual(parseSavedBridges(undefined).settings, { difficulty: "easy", sound: false });
});
