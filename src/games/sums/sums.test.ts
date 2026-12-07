import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SUMS_LEVELS,
  combosFor,
  deduceSums,
  fillSums,
  generateSums,
  isFullSolution,
  isSettled,
  layoutSums,
  runsOf,
  solveSums,
  sumsOf,
} from "./logic";
import {
  applyHint,
  clearBoard,
  combosLeft,
  conflictsOf,
  enterDigit,
  eraseCell,
  hintFor,
  newSums,
  runStates,
  shapeOf,
  toggleNote,
  undo,
  whiteToward,
} from "./state";
import { parseSavedSums, parseSumsGame } from "./storage";
import { createRng } from "../../lib/rng";
import type { SumsGameState } from "../../types/sums";

/** Independent brute force: digits square by square, no repeats in a run, every sum met (stops at `limit`). */
function bruteForce(white: boolean[], sums: number[], n: number, limit = 1000): number {
  const runs = runsOf(white, n);
  const cells = white.flatMap((open, cell) => (open ? [cell] : []));
  const mine = cells.map((cell) => runs.flatMap((run, r) => (run.cells.includes(cell) ? [r] : [])));
  const used = runs.map(() => 0);
  const total = runs.map(() => 0);
  const filled = runs.map(() => 0);
  let found = 0;
  const walk = (i: number) => {
    if (found >= limit) return;
    if (i === cells.length) {
      if (runs.every((_, r) => total[r] === sums[r])) found++;
      return;
    }
    for (let d = 1; d <= 9; d++) {
      // No repeats, no run past its sum, and a finished run exactly on it.
      if (mine[i].some((r) => used[r] & (1 << d) || total[r] + d > sums[r])) continue;
      if (mine[i].some((r) => filled[r] + 1 === runs[r].cells.length && total[r] + d !== sums[r])) continue;
      for (const r of mine[i]) {
        used[r] |= 1 << d;
        total[r] += d;
        filled[r]++;
      }
      walk(i + 1);
      for (const r of mine[i]) {
        used[r] ^= 1 << d;
        total[r] -= d;
        filled[r]--;
      }
    }
  };
  walk(0);
  return found;
}

/** A 3×3 board whose bottom-right 2×2 is white. */
const BLOCK = [false, false, false, false, true, true, false, true, true];

test("runs and their clue squares", () => {
  const runs = runsOf(BLOCK, 3);
  assert.deepEqual(
    runs.map(({ clue, across, cells }) => [clue, across, cells]),
    [
      [3, true, [4, 5]],
      [6, true, [7, 8]],
      [1, false, [4, 7]],
      [2, false, [5, 8]],
    ],
  );
});

test("digit sets for a sum", () => {
  assert.deepEqual(combosFor(2, 3), [[1, 2]]);
  assert.deepEqual(combosFor(2, 17), [[8, 9]]);
  assert.deepEqual(combosFor(3, 6), [[1, 2, 3]]);
  assert.deepEqual(combosFor(3, 24), [[7, 8, 9]]);
  assert.equal(combosFor(2, 10).length, 4);
  assert.deepEqual(combosFor(9, 45), [[1, 2, 3, 4, 5, 6, 7, 8, 9]]);
  assert.deepEqual(combosFor(2, 2), []);
});

test("the combinations settle a small block", () => {
  // 1 2 / 3 4: across 3 and 7, down 4 and 6.
  const sums = sumsOf(runsOf(BLOCK, 3), [0, 0, 0, 0, 1, 2, 0, 3, 4]);
  assert.deepEqual(sums, [3, 7, 4, 6]);
  const cand = deduceSums(BLOCK, sums, 3)!;
  assert.ok([4, 5, 7, 8].every((cell) => isSettled(cand[cell])));
  assert.deepEqual([4, 5, 7, 8].map((cell) => 31 - Math.clz32(cand[cell])), [1, 2, 3, 4]);
  assert.equal(deduceSums(BLOCK, [3, 7, 4, 9], 3), null, "clues that can't all be met");
});

test("the solver's count matches brute force on random small boards", () => {
  const rng = createRng(21);
  let checked = 0;
  let several = 0;
  for (let i = 0; i < 300 && checked < 80; i++) {
    const n = 4 + Math.floor(rng() * 2);
    const white = layoutSums(n, 4, 0.2, rng);
    if (!white || white.filter(Boolean).length > 9) continue;
    const digits = fillSums(white, n, rng, 9);
    if (!digits) continue;
    const runs = runsOf(white, n);
    // Real sums, sometimes nudged so a board may have no answer.
    const sums = sumsOf(runs, digits).map((sum) => (rng() < 0.1 ? sum + 1 : sum));
    const expected = bruteForce(white, sums, n);
    const result = solveSums(white, sums, n, { limit: 1000, budget: 1e6 });
    assert.ok(result.complete);
    assert.equal(result.solutions, expected, JSON.stringify({ n, white, sums }));
    for (const answer of result.found) assert.ok(isFullSolution(white, sums, n, answer));
    if (expected > 1) several++;
    checked++;
  }
  assert.ok(checked >= 60, `checked ${checked}`);
  assert.ok(several > 0, "some boards had several answers");
});

test("every level makes boards with one answer that needs no guessing", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    const { size: n, longest } = SUMS_LEVELS[level];
    for (let seed = 1; seed <= 6; seed++) {
      const { size, white, sums, solution } = generateSums(level, seed * 13);
      assert.equal(size, n);
      assert.ok(isFullSolution(white, sums, n, solution));
      for (let cell = 0; cell < n; cell++) assert.ok(!white[cell] && !white[cell * n], "the clue row and column stay dark");
      const runs = runsOf(white, n);
      assert.ok(runs.every((run) => run.cells.length >= 2 && run.cells.length <= longest));
      // Every white square is in an across run and a down run.
      const counted = new Map<number, number>();
      runs.forEach((run) => run.cells.forEach((cell) => counted.set(cell, (counted.get(cell) ?? 0) + 1)));
      assert.ok(white.every((open, cell) => !open || counted.get(cell) === 2));
      const result = solveSums(white, sums, n, { budget: 1e6 });
      assert.equal(result.solutions, 1);
      assert.equal(result.guessed, false);
      assert.deepEqual(result.found[0], solution);
    }
    assert.deepEqual(generateSums(level, 5), generateSums(level, 5), "same seed, same board");
  }
});

function blockGame(): SumsGameState {
  return {
    difficulty: "easy",
    size: 3,
    seed: 1,
    white: BLOCK,
    sums: [3, 7, 4, 6],
    solution: [0, 0, 0, 0, 1, 2, 0, 3, 4],
    entries: BLOCK.map(() => 0),
    notes: BLOCK.map(() => 0),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

test("digits and notes: entering, toggling, erasing, undo, clear", () => {
  let game = blockGame();
  game = toggleNote(game, 5, 2);
  game = toggleNote(game, 7, 2);
  game = toggleNote(game, 8, 2);
  game = enterDigit(game, 4, 2);
  assert.equal(game.entries[4], 2);
  assert.equal(game.notes[5] & (1 << 2), 0, "the digit leaves notes along the across run");
  assert.equal(game.notes[7] & (1 << 2), 0, "and the down run");
  assert.notEqual(game.notes[8] & (1 << 2), 0, "but not elsewhere");
  assert.equal(toggleNote(game, 4, 5), game, "no notes on a filled square");
  game = enterDigit(game, 4, 2);
  assert.equal(game.entries[4], 0, "the same digit again clears it");
  game = undo(game);
  assert.equal(game.entries[4], 2);
  game = eraseCell(game, 4);
  assert.equal(game.entries[4], 0);
  assert.equal(enterDigit(game, 0, 5), game, "dark squares take nothing");
  game = clearBoard(game);
  assert.ok(game.entries.every((d) => !d) && game.notes.every((m) => !m));
});

test("repeats, run states and the combinations left", () => {
  let game = blockGame();
  const shape = shapeOf(game);
  game = enterDigit(enterDigit(game, 4, 3), 5, 3);
  assert.deepEqual(
    conflictsOf(game, shape).flatMap((on, cell) => (on ? [cell] : [])),
    [4, 5],
  );
  assert.equal(runStates(game, shape)[0], "over", "3 + 3 is a repeat and too much for 3");
  game = enterDigit(enterDigit(blockGame(), 4, 1), 5, 2);
  assert.equal(runStates(game, shape)[0], "done");
  assert.deepEqual(combosLeft(game, shape.runs[2], 4), [[1, 3]]);
  assert.deepEqual(combosLeft(blockGame(), { clue: 0, across: true, cells: [4, 5] }, 10).length, 4);
});

test("hints fix a wrong digit first; filling the answer solves it", () => {
  let game = enterDigit(blockGame(), 4, 9);
  assert.equal(hintFor(game), 4);
  game = applyHint(game);
  assert.equal(game.entries[4], 1);
  assert.equal(game.hints, 1);
  for (const cell of [5, 7, 8]) game = enterDigit(game, cell, game.solution[cell]);
  assert.equal(game.status, "solved");
  assert.equal(enterDigit(game, 4, 5), game, "nothing changes once solved");
});

test("the keyboard skips dark squares", () => {
  const game = blockGame();
  assert.equal(whiteToward(game, 4, 0, 1), 5);
  assert.equal(whiteToward(game, 4, -1, 0), -1);
  assert.equal(whiteToward(game, 8, 0, -1), 7);
});

test("saves are checked: damaged entries are dropped, a damaged board is rejected", () => {
  const game = newSums("easy", 2);
  const first = game.white.indexOf(true);
  const played = enterDigit(game, first, game.solution[first]);
  assert.deepEqual(parseSumsGame(JSON.parse(JSON.stringify(played))), played);
  const damaged = parseSumsGame({ ...played, entries: played.entries.map(() => 12) });
  assert.ok(damaged && damaged.entries.every((d) => d === 0));
  assert.equal(parseSumsGame({ ...played, sums: played.sums.map((s) => s + 1) }), undefined);
  assert.equal(parseSumsGame({ ...played, white: played.white.map(() => true) }), undefined);
  assert.equal(parseSumsGame({ ...played, size: 9 }), undefined);
  const saved = parseSavedSums({ version: 1, settings: { difficulty: "hard", sound: true, combos: false }, game: played });
  assert.deepEqual(saved.settings, { difficulty: "hard", sound: true, combos: false });
  assert.deepEqual(saved.game, played);
  assert.deepEqual(parseSavedSums({ version: 1, settings: {} }).settings, { difficulty: "easy", sound: false, combos: true });
});
