import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GARDEN_LEVELS,
  around,
  blockedBy,
  generateGarden,
  growBeds,
  isValidGarden,
  randomLayout,
  solveGarden,
} from "./logic";
import {
  CROSS,
  EMPTY,
  FLOWER,
  applyHint,
  blockedCells,
  clearMarks,
  conflicts,
  crossCells,
  cycle,
  hintFor,
  newGarden,
  setMark,
  undo,
} from "./state";
import { parseGardenGame, parseSavedGarden } from "./storage";
import { createRng } from "../../lib/rng";

/** Independent brute force: counts solutions, stopping at 2. */
function countSolutions(beds: number[], n: number): number {
  let found = 0;
  const cols: number[] = [];
  const go = (row: number) => {
    if (found > 1) return;
    if (row === n) {
      found++;
      return;
    }
    for (let col = 0; col < n; col++) {
      const cell = row * n + col;
      if (cols.includes(col) || (row > 0 && Math.abs(cols[row - 1] - col) <= 1)) continue;
      if (cols.some((c, r) => beds[r * n + c] === beds[cell])) continue;
      cols.push(col);
      go(row + 1);
      cols.pop();
    }
  };
  go(0);
  return found;
}

test("neighbours and blocked cells", () => {
  assert.deepEqual(around(0, 6).sort((a, b) => a - b), [1, 6, 7]);
  assert.equal(around(14, 6).length, 8);
  const beds = Array(36).fill(0).map((_, i) => Math.floor(i / 6)); // one bed per row
  const blocked = new Set(blockedBy(14, beds, 6));
  assert.ok(blocked.has(12) && blocked.has(2) && blocked.has(7) && blocked.has(21), "row, column, neighbours");
  assert.ok(!blocked.has(14) && !blocked.has(0));
});

test("layouts have one flower per row and column, none touching; beds cover the garden", () => {
  const rng = createRng(3);
  for (const n of [6, 7, 8]) {
    const flowers = randomLayout(n, rng);
    const beds = growBeds(flowers, n, rng);
    assert.equal(new Set(flowers.map((c) => c % n)).size, n);
    assert.ok(flowers.every((c) => around(c, n).every((o) => !flowers.includes(o))));
    assert.ok(beds.every((b) => b >= 0 && b < n));
    assert.deepEqual(new Set(flowers.map((c) => beds[c])).size, n, "one flower per bed");
    assert.ok(isValidGarden(flowers, beds, n));
  }
});

test("every garden has exactly one solution, found by logic", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    const level = GARDEN_LEVELS[difficulty];
    for (let seed = 1; seed <= 25; seed++) {
      const garden = generateGarden(difficulty, seed * 17);
      assert.equal(garden.size, level.size);
      assert.ok(isValidGarden(garden.solution, garden.beds, garden.size));
      assert.equal(countSolutions(garden.beds, garden.size), 1, `${difficulty} ${seed} unique`);
      const result = solveGarden(garden.beds, garden.size, level);
      assert.ok(result.solved, `${difficulty} ${seed} solvable by logic`);
      assert.deepEqual(result.flowers, garden.solution);
    }
  }
});

test("easy needs only the basic steps; hard needs more", () => {
  for (let seed = 1; seed <= 10; seed++) {
    const easy = generateGarden("easy", seed);
    assert.ok(solveGarden(easy.beds, easy.size, { depth: 1, lookahead: false }).solved);
    const hard = generateGarden("hard", seed);
    assert.ok(solveGarden(hard.beds, hard.size, GARDEN_LEVELS.hard).usedAdvanced);
  }
});

test("the same seed gives the same garden", () => {
  assert.deepEqual(generateGarden("medium", 42), generateGarden("medium", 42));
  assert.notDeepEqual(generateGarden("medium", 42).beds, generateGarden("medium", 43).beds);
});

test("playing: tapping, crossing strokes, conflicts, blocked cells, undo, hints, solving", () => {
  let game = newGarden("easy", 11);
  const [first, second] = game.solution;
  game = cycle(game, first);
  assert.equal(game.marks[first], CROSS);
  game = cycle(game, first);
  assert.equal(game.marks[first], FLOWER);
  game = cycle(game, first);
  assert.equal(game.marks[first], EMPTY);
  game = setMark(game, first, FLOWER);
  assert.equal(game.marks[first], FLOWER);
  assert.ok(
    around(first, game.size).every((cell) => blockedCells(game).has(cell)),
    "a flower blocks its neighbours",
  );

  // A flower next to another is a conflict.
  const touching = around(first, game.size)[0];
  const clash = setMark(game, touching, FLOWER);
  assert.ok(conflicts(clash).has(touching) && conflicts(clash).has(first));
  assert.equal(conflicts(game).size, 0);

  // One drag crosses every empty cell it passed, as one undo step.
  const before = game.marks;
  game = crossCells(game, [0, 1, 2, first]);
  assert.ok([0, 1, 2].every((c) => c === first || game.marks[c] === CROSS));
  assert.equal(game.marks[first], FLOWER, "drags never cover a flower");
  game = undo(game);
  assert.deepEqual(game.marks, before);

  // Hints: take back a wrong flower, uncover a crossed-out answer, then plant.
  const wrongCell = game.marks.findIndex((m, c) => m === EMPTY && !game.solution.includes(c));
  game = setMark(game, wrongCell, FLOWER);
  assert.deepEqual(hintFor(game), { cell: wrongCell, mark: CROSS });
  game = applyHint(game);
  game = setMark(game, second, CROSS);
  assert.deepEqual(hintFor(game), { cell: second, mark: EMPTY });
  game = applyHint(game);
  assert.equal(game.hints, 2);
  while (game.status === "playing") game = applyHint(game);
  assert.equal(game.status, "solved");
  assert.equal(cycle(game, 0), game, "a solved garden is finished");

  game = clearMarks(newGarden("easy", 11));
  assert.ok(game.marks.every((m) => m === EMPTY));
});

test("saved games are validated", () => {
  const game = setMark(newGarden("medium", 5), 0, CROSS);
  assert.deepEqual(parseGardenGame(JSON.parse(JSON.stringify(game))), game);
  const broken = (patch: object) => parseGardenGame({ ...game, ...patch });
  assert.equal(broken({ size: 6 }), undefined);
  assert.equal(broken({ marks: game.marks.slice(1) }), undefined);
  assert.equal(broken({ marks: game.marks.map(() => 3) }), undefined);
  assert.equal(broken({ beds: game.beds.map(() => 0) }), undefined, "beds must hold one flower each");
  assert.equal(broken({ solution: [...game.solution].reverse() }), undefined);
  assert.deepEqual(broken({ history: [[9]] })?.history, [], "bad undo history is dropped");
  const saved = parseSavedGarden({ version: 1, settings: { difficulty: "hard", showBlocked: true }, game });
  assert.equal(saved.settings.difficulty, "hard");
  assert.equal(saved.settings.showBlocked, true);
  assert.equal(saved.settings.sound, false);
});
