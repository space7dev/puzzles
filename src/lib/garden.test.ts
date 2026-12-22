import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blossomCount,
  flowerKey,
  flowerSpot,
  gardenPlots,
  newFlowers,
  parseSeen,
  seenAfter,
  treeGrowth,
} from "./garden";
import { recentWeeks } from "./daily";
import { emptyStats } from "./stats";
import { GAME_IDS } from "../types/game";

test("recent weeks run Monday to Sunday and end with today's week", () => {
  const days = recentWeeks("2026-12-22", 2); // a Tuesday
  assert.equal(days.length, 14);
  assert.equal(days[0], "2026-12-14");
  assert.equal(days[8], "2026-12-22");
  assert.equal(days[13], "2026-12-27");
});

test("each day's plot holds a flower per daily puzzle solved, in game order", () => {
  const stats = emptyStats();
  stats.dailies = { "2026-12-21": ["words", "slide"], "2026-12-22": ["sudoku"], "2026-11-01": ["mines"] };
  const plots = gardenPlots(stats, "2026-12-22", 4);
  assert.equal(plots.length, 28);
  const monday = plots.find((p) => p.date === "2026-12-21")!;
  assert.deepEqual(monday.flowers, ["slide", "words"]);
  assert.deepEqual([monday.row, monday.column], [3, 0]);
  const today = plots.find((p) => p.today)!;
  assert.equal(today.date, "2026-12-22");
  assert.deepEqual(today.flowers, ["sudoku"]);
  assert.equal(plots.filter((p) => p.future).length, 5);
  // Weeks that have left the bed aren't shown.
  assert.ok(!plots.some((p) => p.flowers.includes("mines")));
});

test("every puzzle has its own spot in a plot, well apart", () => {
  const spots = GAME_IDS.map(flowerSpot);
  for (const [x, y] of spots) assert.ok(Math.hypot(x, y) <= 0.4 + 1e-9);
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++)
      assert.ok(Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1]) > 0.12);
});

test("the tree grows with every daily puzzle, slower as it gets big", () => {
  assert.deepEqual(treeGrowth(0), { stage: "Seed", growth: 0 });
  assert.equal(treeGrowth(1).stage, "Seedling");
  assert.equal(treeGrowth(7).stage, "Sapling");
  assert.equal(treeGrowth(30).stage, "Young tree");
  assert.equal(treeGrowth(100).stage, "Blossoming tree");
  assert.equal(treeGrowth(400).stage, "Old tree");
  let last = 0;
  for (const n of [1, 5, 30, 100, 365, 1000]) {
    const { growth } = treeGrowth(n);
    assert.ok(growth > last && growth < 1);
    last = growth;
  }
  assert.ok(treeGrowth(10).growth - treeGrowth(0).growth > treeGrowth(400).growth - treeGrowth(390).growth);
});

test("blossoms count days with a daily done, up to a limit", () => {
  const stats = emptyStats();
  assert.equal(blossomCount(stats), 0);
  stats.dailies = { "2026-12-21": ["words", "slide"], "2026-12-22": ["sudoku"] };
  assert.equal(blossomCount(stats), 2);
  assert.equal(blossomCount(stats, 1), 1);
});

test("only flowers not shown before grow in, and the memory keeps to the bed", () => {
  const stats = emptyStats();
  stats.dailies = { "2026-12-21": ["words", "slide"], "2026-12-22": ["sudoku"] };
  const plots = gardenPlots(stats, "2026-12-22", 2);
  const seen = parseSeen([flowerKey("2026-12-21", "slide"), "2026-01-01:mines", 4, null]);
  assert.deepEqual(
    [...newFlowers(plots, seen)].sort(),
    ["2026-12-21:words", "2026-12-22:sudoku"],
  );
  assert.deepEqual(parseSeen("nope"), new Set());
  assert.deepEqual(seenAfter(plots).sort(), ["2026-12-21:slide", "2026-12-21:words", "2026-12-22:sudoku"]);
  assert.equal(newFlowers(plots, new Set(seenAfter(plots))).size, 0);
});
