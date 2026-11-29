import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  dailyFor,
  dailyNumber,
  dailySeed,
  dayIndex,
  isDateKey,
  parseDaily,
  todayKey,
} from "./daily";
import {
  addSolve,
  dailyStreak,
  difficultyVariant,
  emptyStats,
  parseStats,
  streak,
  totals,
  variantsOf,
  type Solve,
} from "./stats";
import { createRng } from "./rng";
import { dailyBoard } from "../games/mines/state";
import { newGame } from "../games/sudoku/state";
import { newPipes } from "../games/pipes/state";
import { newWordSearch } from "../games/words/state";
import { newPuzzle } from "../games/nonogram/state";
import { shuffleTiles } from "../games/slide/puzzle";
import { GAME_IDS } from "../types/game";

test("date keys are local calendar dates", () => {
  assert.equal(todayKey(new Date(2026, 10, 27, 23, 59)), "2026-11-27");
  assert.equal(todayKey(new Date(2026, 0, 5, 0, 1)), "2026-01-05");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(dayIndex("2026-02-30"), null);
  assert.ok(isDateKey("2026-11-27"));
  assert.ok(!isDateKey("2026-13-01") && !isDateKey("27/11/2026") && !isDateKey(3));
  assert.equal(dailyNumber("2026-01-01"), 1);
  assert.equal(dailyNumber("2026-11-27"), 331);
});

test("daily seeds depend on the game and the date only", () => {
  assert.equal(dailySeed("sudoku", "2026-11-27"), dailySeed("sudoku", "2026-11-27"));
  assert.notEqual(dailySeed("sudoku", "2026-11-27"), dailySeed("sudoku", "2026-11-28"));
  assert.notEqual(dailySeed("sudoku", "2026-11-27"), dailySeed("mines", "2026-11-27"));
  const seeds = new Set(Array.from({ length: 365 }, (_, i) => dailySeed("pipes", addDays("2026-01-01", i))));
  assert.equal(seeds.size, 365);
});

test("a saved daily is only used on its own date", () => {
  const parse = (game: unknown) => (typeof game === "number" ? game : undefined);
  const saved = parseDaily({ date: "2026-11-27", game: 5 }, parse);
  assert.deepEqual(saved, { date: "2026-11-27", game: 5 });
  assert.equal(dailyFor(saved, "2026-11-27"), 5);
  assert.equal(dailyFor(saved, "2026-11-28"), undefined);
  assert.equal(parseDaily({ date: "yesterday", game: 5 }, parse), undefined);
  assert.equal(parseDaily({ date: "2026-11-27", game: "broken" }, parse), undefined);
  assert.equal(parseDaily(undefined, parse), undefined);
});

test("every game's daily puzzle is the same each time it's made", () => {
  const seed = dailySeed("any", "2026-11-27");
  assert.deepEqual(newGame("medium", seed).puzzle, newGame("medium", seed).puzzle);
  const field = dailyBoard(seed);
  assert.deepEqual(field.mines, dailyBoard(seed).mines);
  assert.equal(field.status, "playing");
  assert.ok(field.revealed.filter(Boolean).length > 1, "the start area is open");
  assert.deepEqual(newPipes("medium", seed).rotations, newPipes("medium", seed).rotations);
  assert.deepEqual(newWordSearch("medium", "any", seed).letters, newWordSearch("medium", "any", seed).letters);
  assert.deepEqual(newPuzzle("medium", seed).solution, newPuzzle("medium", seed).solution);
  assert.deepEqual(
    shuffleTiles(4, "medium", createRng(seed)),
    shuffleTiles(4, "medium", createRng(seed)),
  );
});

const solve = (patch: Partial<Solve> = {}): Solve => ({
  game: "sudoku",
  id: "sudoku:1",
  ...difficultyVariant("medium"),
  time: 300,
  assisted: false,
  daily: null,
  ...patch,
});

test("solves add up per variant, with best times only without help", () => {
  let stats = addSolve(emptyStats(), solve(), "2026-11-27");
  stats = addSolve(stats, solve({ id: "sudoku:2", time: 200, assisted: true }), "2026-11-27");
  stats = addSolve(stats, solve({ id: "sudoku:3", time: 250 }), "2026-11-28");
  stats = addSolve(stats, solve({ id: "sudoku:4", time: 400 }), "2026-11-28");
  const medium = stats.games.sudoku!.medium;
  assert.equal(medium.solved, 4);
  assert.equal(medium.totalTime, 1150);
  assert.equal(medium.best, 250, "the assisted 200 doesn't count");
  assert.equal(medium.label, "Medium");
  assert.deepEqual(stats.days, { "2026-11-27": 2, "2026-11-28": 2 });
  // Only assisted solves: no best time yet.
  const helped = addSolve(emptyStats(), solve({ assisted: true }), "2026-11-27");
  assert.equal(helped.games.sudoku!.medium.best, null);
});

test("the same solve is never counted twice", () => {
  const once = addSolve(emptyStats(), solve({ daily: "2026-11-27" }), "2026-11-27");
  assert.equal(addSolve(once, solve({ daily: "2026-11-27" }), "2026-11-27"), once);
  assert.equal(totals(once).solved, 1);
  assert.deepEqual(once.dailies, { "2026-11-27": ["sudoku"] });
});

test("variants sort by rank and totals cover every game", () => {
  let stats = emptyStats();
  stats = addSolve(stats, solve({ id: "a", ...difficultyVariant("hard") }), "2026-11-27");
  stats = addSolve(stats, solve({ id: "b", ...difficultyVariant("easy") }), "2026-11-27");
  stats = addSolve(stats, solve({ id: "c", game: "pipes", ...difficultyVariant("medium", 7), daily: "2026-11-27" }), "2026-11-27");
  assert.deepEqual(variantsOf(stats, "sudoku").map((v) => v.key), ["easy", "hard"]);
  assert.equal(variantsOf(stats, "pipes")[0].label, "Medium · 7×7");
  assert.deepEqual(variantsOf(stats, "mines"), []);
  assert.deepEqual(totals(stats), { solved: 3, dailies: 1, daysPlayed: 1 });
});

test("streaks count days in a row, and today isn't over yet", () => {
  const today = "2026-11-27";
  assert.deepEqual(streak([], today), { current: 0, best: 0 });
  assert.deepEqual(streak(["2026-11-25", "2026-11-26"], today), { current: 2, best: 2 });
  assert.deepEqual(streak(["2026-11-25", "2026-11-26", today], today), { current: 3, best: 3 });
  assert.deepEqual(streak(["2026-11-25"], today), { current: 0, best: 1 }, "a missed day breaks it");
  assert.deepEqual(
    streak(["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", today], today),
    { current: 1, best: 4 },
  );
  assert.deepEqual(streak(["2026-12-31", "2027-01-01"], "2027-01-01"), { current: 2, best: 2 });
  const stats = addSolve(emptyStats(), solve({ daily: "2026-11-26" }), "2026-11-26");
  assert.deepEqual(dailyStreak(stats, today), { current: 1, best: 1 });
});

test("damaged stats keep whatever is still valid", () => {
  assert.deepEqual(parseStats(undefined, GAME_IDS), emptyStats());
  assert.deepEqual(parseStats({ version: 2 }, GAME_IDS), emptyStats());
  const parsed = parseStats(
    {
      version: 1,
      games: {
        sudoku: {
          medium: { label: "Medium", rank: 1, solved: 3, totalTime: 900, best: 250 },
          broken: { label: "Hard", rank: 2, solved: -1, totalTime: 0, best: null },
        },
        retired: { easy: { label: "Easy", rank: 0, solved: 1, totalTime: 1, best: 1 } },
        mines: "nope",
      },
      days: { "2026-11-27": 2, "not a date": 4, "2026-11-28": "x" },
      dailies: { "2026-11-27": ["sudoku", "retired"], "2026-11-28": "sudoku" },
      recent: ["sudoku:1", 7],
    },
    GAME_IDS,
  );
  assert.deepEqual(Object.keys(parsed.games), ["sudoku"]);
  assert.deepEqual(Object.keys(parsed.games.sudoku!), ["medium"]);
  assert.deepEqual(parsed.days, { "2026-11-27": 2 });
  assert.deepEqual(parsed.dailies, { "2026-11-27": ["sudoku"] });
  assert.deepEqual(parsed.recent, ["sudoku:1"]);
});
