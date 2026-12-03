import { test } from "node:test";
import assert from "node:assert/strict";
import { DOTS_LEVELS, MAX_PAIRS, adjacent, countSolutions, generateDots, isFullSolution, joinedPaths } from "./logic";
import {
  applyHint,
  beginStroke,
  clearAll,
  clearPair,
  commitStroke,
  filledCount,
  hintFor,
  isLinked,
  linkedCount,
  newDots,
  strokeTowards,
  undo,
  withStroke,
} from "./state";
import { areValidLines, parseDotsGame, parseSavedDots } from "./storage";
import { createRng } from "../../lib/rng";
import type { DotsGameState } from "../../types/dots";

/**
 * Independent brute force: routes the pairs one after another through every
 * possible simple path, and counts the ways that fill the board (stops at 2).
 */
function bruteForce(pairs: [number, number][], n: number): number {
  const used = Array<boolean>(n * n).fill(false);
  for (const [a, b] of pairs) used[a] = used[b] = true;
  let found = 0;
  const near = (cell: number) =>
    [cell - n, cell + n, cell % n ? cell - 1 : -1, cell % n < n - 1 ? cell + 1 : -1].filter((m) => m >= 0 && m < n * n);
  const route = (pair: number) => {
    if (found > 1) return;
    if (pair === pairs.length) {
      if (used.every(Boolean)) found++;
      return;
    }
    const [from, to] = pairs[pair];
    const walk = (cell: number) => {
      for (const m of near(cell)) {
        if (m === to) route(pair + 1);
        else if (!used[m]) {
          used[m] = true;
          walk(m);
          used[m] = false;
        }
        if (found > 1) return;
      }
    };
    walk(from);
  };
  route(0);
  return found;
}

/**
 * A hand-made 3×3 board with one answer:
 *   1 . .      1 runs along the top and down the right: 0 1 2 5 8
 *   . 2 .      2 goes left, down and right: 4 3 6 7
 *   . 2 1
 */
const tiny = (): DotsGameState => ({
  difficulty: "easy",
  size: 3,
  seed: 1,
  pairs: [
    [0, 8],
    [4, 7],
  ],
  solution: [
    [0, 1, 2, 5, 8],
    [4, 3, 6, 7],
  ],
  paths: [[], []],
  moves: 0,
  elapsed: 0,
  hints: 0,
  status: "playing",
  history: [],
});

test("joined paths cover the board and never touch themselves", () => {
  const rng = createRng(4);
  for (const n of [5, 7, 9]) {
    const paths = joinedPaths(n, n, rng);
    const cells = paths.flat();
    assert.equal(cells.length, n * n);
    assert.equal(new Set(cells).size, n * n);
    for (const path of paths) {
      path.forEach((cell, i) => i && assert.ok(adjacent(path[i - 1], cell, n), "steps between neighbours"));
      for (let i = 0; i < path.length; i++)
        for (let j = i + 2; j < path.length; j++) assert.ok(!adjacent(path[i], path[j], n), "no self-touching");
    }
  }
});

test("every generated board has exactly one answer", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    const { size, pairs: [fewest, most] } = DOTS_LEVELS[difficulty];
    for (let seed = 1; seed <= 20; seed++) {
      const puzzle = generateDots(difficulty, seed * 31);
      assert.equal(puzzle.size, size);
      assert.ok(puzzle.pairs.length >= fewest && puzzle.pairs.length <= most && most <= MAX_PAIRS);
      assert.ok(isFullSolution(puzzle.pairs, puzzle.solution, size), "the stored answer fills the board");
      assert.ok(puzzle.solution.every((path) => path.length >= 3 && !adjacent(path[0], path[path.length - 1], size)));
      const check = countSolutions(puzzle.pairs, size, 2, 2_000_000);
      assert.ok(check.complete);
      assert.equal(check.solutions, 1, `${difficulty} seed ${seed}`);
      assert.deepEqual(check.found[0], puzzle.solution);
    }
  }
  // An unrelated brute force agrees on the small boards.
  for (let seed = 1; seed <= 8; seed++) {
    const puzzle = generateDots("easy", seed * 101);
    assert.equal(bruteForce(puzzle.pairs, puzzle.size), 1, `easy seed ${seed}`);
  }
  assert.deepEqual(generateDots("medium", 77), generateDots("medium", 77), "same seed, same board");
});

test("the solver agrees with brute force, including boards with several answers", () => {
  const rng = createRng(12);
  let several = 0;
  for (let i = 0; i < 60; i++) {
    const n = i % 2 ? 4 : 5;
    const paths = joinedPaths(n, n === 4 ? 3 : 4, rng);
    if (paths.some((path) => path.length < 2)) continue;
    const pairs = paths.map((path) => [path[0], path[path.length - 1]] as [number, number]);
    const check = countSolutions(pairs, n);
    assert.ok(check.complete);
    assert.equal(check.solutions, bruteForce(pairs, n));
    check.found.forEach((answer) => assert.ok(isFullSolution(pairs, answer, n)));
    if (check.solutions > 1) several++;
  }
  assert.ok(several > 0, "some boards had more than one answer");
  assert.equal(countSolutions(tiny().pairs, 3).solutions, 1);
  assert.equal(bruteForce(tiny().pairs, 3), 1);
});

test("drawing: from a dot, cutting, rubbing out, walls, linking", () => {
  const game = tiny();
  // Can't start on an empty square.
  assert.equal(beginStroke(game, 1), null);
  let stroke = beginStroke(game, 0)!;
  assert.deepEqual(stroke, { pair: 0, path: [0] });
  // A drag straight to the far corner goes one square at a time.
  stroke = { ...stroke, path: strokeTowards(game, stroke, 2) };
  assert.deepEqual(stroke.path, [0, 1, 2]);
  // Going back rubs out.
  assert.deepEqual(strokeTowards(game, stroke, 1), [0, 1]);
  // Another pair's dot is a wall: the line stops next to it.
  assert.deepEqual(strokeTowards(game, { pair: 0, path: [0] }, 4), [0, 3]);
  // Reaching the partner links the pair; it goes no further.
  stroke = { ...stroke, path: strokeTowards(game, stroke, 8) };
  assert.deepEqual(stroke.path, [0, 1, 2, 5, 8]);
  assert.ok(isLinked(game, 0, stroke.path));
  assert.deepEqual(strokeTowards(game, stroke, 7), stroke.path);
  let next = commitStroke(game, stroke);
  assert.equal(next.moves, 1);
  assert.equal(linkedCount(next), 1);
  assert.equal(filledCount(next), 7);
  assert.equal(commitStroke(next, stroke), next, "drawing the same line again is not a move");

  // Pair 2 cuts across pair 1's line; the part beyond the cut goes.
  const cut = { pair: 1, path: [4, 5, 2] };
  assert.deepEqual(withStroke(next.paths, cut)[0], [0, 1]);
  next = commitStroke(next, cut);
  assert.deepEqual(next.paths, [[0, 1], [4, 5, 2]]);
  // Picking up a line in the middle keeps it up to there.
  assert.deepEqual(beginStroke(next, 5), { pair: 1, path: [4, 5] });
  // A tap on a dot clears its line.
  next = commitStroke(next, beginStroke(next, 7)!);
  assert.deepEqual(next.paths[1], []);
  next = undo(next);
  assert.deepEqual(next.paths[1], [4, 5, 2]);
  assert.deepEqual(clearPair(next, 1).paths[1], []);
  assert.deepEqual(clearAll(next).paths, [[], []]);
});

test("solved only when every pair is linked and every square filled", () => {
  let game = tiny();
  game = commitStroke(game, { pair: 0, path: [0, 1, 2, 5, 8] });
  game = commitStroke(game, { pair: 1, path: [7, 4] });
  assert.equal(linkedCount(game), 2);
  assert.equal(game.status, "playing", "squares 3 and 6 are still empty");
  game = commitStroke(game, { pair: 1, path: [7, 6, 3, 4] });
  assert.equal(game.status, "solved");
  assert.equal(undo(game), game, "a solved board stays solved");
});

test("hints draw the answer one pair at a time, cutting wrong lines", () => {
  let game = newDots("medium", 5);
  // A wrong line for pair 0 that blocks part of the answer.
  const first = game.solution[0];
  game = commitStroke(game, { pair: 0, path: first.slice(0, 2) });
  assert.equal(hintFor(game), 0, "a line already on track is finished first");
  for (let i = 0; i < game.pairs.length && game.status === "playing"; i++) game = applyHint(game);
  assert.equal(game.status, "solved");
  assert.ok(game.hints >= 1);
  assert.equal(hintFor(game), -1);
});

test("saves are checked before use", () => {
  const game = newDots("easy", 9);
  const played = commitStroke(game, { pair: 0, path: game.solution[0].slice(0, 2) });
  assert.deepEqual(parseDotsGame(JSON.parse(JSON.stringify(played))), played);
  assert.equal(parseDotsGame({ ...played, size: 6 }), undefined);
  assert.equal(parseDotsGame({ ...played, solution: played.solution.slice(1) }), undefined);
  assert.equal(parseDotsGame({ ...played, pairs: [[0, 1]] }), undefined);
  // Broken lines are dropped, keeping the puzzle.
  const broken = parseDotsGame({ ...played, paths: played.paths.map((_, i) => (i === 0 ? [game.pairs[1][0], 99] : [])) });
  assert.ok(broken);
  assert.ok(broken.paths.every((path) => !path.length));
  // Lines can't pass through another pair's dot, or jump.
  const [a] = game.pairs[0];
  assert.equal(areValidLines(game.pairs, [[a, a + 2], ...game.pairs.slice(1).map(() => [])], 5), false);
  assert.equal(areValidLines(game.pairs, game.solution, 5), true);
  assert.deepEqual(parseSavedDots(undefined).settings, { difficulty: "easy", sound: false });
  assert.equal(parseSavedDots({ version: 1, settings: { difficulty: "huge" } }).settings.difficulty, "easy");
});
