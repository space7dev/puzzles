import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NONOGRAM_SIZES,
  cluesFor,
  cluesOf,
  generateNonogram,
  givensForSolvable,
  lineSolve,
  nonogramFromPicture,
  solveLine,
  thresholdPicture,
  type Known,
} from "./logic";
import {
  applyHint,
  applyMarks,
  clearMarks,
  hintTarget,
  isSolved,
  lineMatches,
  newPuzzle,
  strokeCells,
  strokeTargets,
  strokeValue,
  undo,
} from "./state";
import { parseNonogramGame, parseSavedNonogram } from "./storage";
import { createRng } from "../../lib/rng";

const U: Known = -1;

test("clues are the runs of filled cells", () => {
  assert.deepEqual(cluesOf([true, true, false, true, false]), [2, 1]);
  assert.deepEqual(cluesOf([false, false]), []);
  assert.deepEqual(cluesOf([true, true, true]), [3]);
});

test("line solver: overlaps, full lines, contradictions", () => {
  // A 4 in 5 cells: the middle three must be filled.
  assert.deepEqual(solveLine([4], [U, U, U, U, U]), [U, 1, 1, 1, U]);
  // 2 1 in 4 cells has exactly one arrangement.
  assert.deepEqual(solveLine([2, 1], [U, U, U, U]), [1, 1, 0, 1]);
  // Empty clue: all empty.
  assert.deepEqual(solveLine([], [U, U, U]), [0, 0, 0]);
  // Known cells constrain: a 1 that must be at the end.
  assert.deepEqual(solveLine([1], [0, 0, U]), [0, 0, 1]);
  // No arrangement fits.
  assert.equal(solveLine([3], [U, 0, U]), null);
  assert.equal(solveLine([], [1, U]), null);
});

test("random puzzles: line-solvable to the exact solution", () => {
  for (const size of Object.values(NONOGRAM_SIZES))
    for (let seed = 1; seed <= 25; seed++) {
      const { solution, givens } = generateNonogram(size, seed * 101);
      const { rows, cols } = cluesFor(solution, size);
      const start: Known[] = Array(size * size).fill(U);
      for (const cell of givens) start[cell] = solution[cell] ? 1 : 0;
      const result = lineSolve(rows, cols, start);
      assert.ok(result.solved, `size ${size} seed ${seed}`);
      assert.deepEqual(result.grid.map((v) => v === 1), solution);
    }
  assert.deepEqual(generateNonogram(10, 5), generateNonogram(10, 5));
});

test("givens make an ambiguous pattern solvable", () => {
  // A checkerboard 2×2 is ambiguous (two solutions) without help.
  const solution = [true, false, false, true];
  const { rows, cols } = cluesFor(solution, 2);
  assert.equal(lineSolve(rows, cols).solved, false);
  const givens = givensForSolvable(solution, createRng(1));
  assert.equal(givens.length, 1);
  const start: Known[] = [U, U, U, U];
  start[givens[0]] = solution[givens[0]] ? 1 : 0;
  assert.ok(lineSolve(rows, cols, start).solved);
});

test("pictures: darker cells are filled, about half the grid", () => {
  const gradient = Array.from({ length: 100 }, (_, i) => (i / 99) * 255);
  const filled = thresholdPicture(gradient);
  const share = filled.filter(Boolean).length / 100;
  assert.ok(share >= 0.4 && share <= 0.6, `share ${share}`);
  assert.ok(filled[0] && !filled[99]);
  const flat = thresholdPicture(Array(25).fill(120));
  assert.equal(flat.length, 25);
  const { solution, givens } = nonogramFromPicture(gradient, 3);
  const { rows, cols } = cluesFor(solution, 10);
  const start: Known[] = Array(100).fill(U);
  for (const cell of givens) start[cell] = solution[cell] ? 1 : 0;
  assert.ok(lineSolve(rows, cols, start).solved);
});

test("strokes stay on one line and respect existing marks", () => {
  assert.deepEqual(strokeCells(0, 3, 5), [0, 1, 2, 3]);
  assert.deepEqual(strokeCells(12, 2, 5), [2, 7, 12]);
  assert.deepEqual(strokeCells(0, 6, 5), [0, 1]); // diagonal snaps to row
  assert.equal(strokeValue(0, "fill"), 1);
  assert.equal(strokeValue(1, "fill"), 0);
  assert.equal(strokeValue(1, "cross"), 2);
  const game = newPuzzle("easy", 4);
  const crossed = applyMarks(game, [1], 2);
  const free = [0, 1, 2, 3, 4].filter((c) => !game.givens.includes(c));
  const targets = strokeTargets(crossed, free, 1, 0);
  assert.ok(!targets.includes(1), "filling doesn't paint over crosses");
});

test("marking, undo, clear, hints and solving", () => {
  const game = newPuzzle("medium", 11);
  const free = game.marks.findIndex((_, c) => !game.givens.includes(c));
  const a = applyMarks(game, [free], 1);
  assert.equal(a.marks[free], 1);
  assert.equal(a.history.length, 1);
  assert.deepEqual(undo(a).marks, game.marks);
  assert.deepEqual(clearMarks(a).marks, game.marks);
  // Hints fix wrong marks first, then follow logic.
  const wrongCell = game.solution.findIndex((f, c) => !f && !game.givens.includes(c));
  const wrong = applyMarks(game, [wrongCell], 1);
  assert.equal(hintTarget(wrong), wrongCell);
  let state = game;
  for (let i = 0; i < 200 && state.status === "playing"; i++)
    state = applyHint(state, hintTarget(state));
  assert.equal(state.status, "solved");
  assert.ok(isSolved(state.solution, state.marks));
  assert.ok(state.marks.every((m) => m !== 0), "solved board is fully marked");
  const { rows } = cluesFor(state.solution, state.size);
  assert.ok(lineMatches(rows[0], state.marks.slice(0, state.size)));
});

test("saved puzzles are validated", () => {
  const game = newPuzzle("hard", 2);
  const saved = parseSavedNonogram({
    version: 1,
    settings: { difficulty: "medium", source: "picture", pictureId: "x" },
    game,
  });
  assert.equal(saved.settings.source, "picture");
  assert.equal(saved.settings.pictureId, "x");
  assert.equal(saved.settings.zoom, false, "zoom is off unless saved on");
  const zoomed = parseSavedNonogram({ version: 1, settings: { zoom: true } });
  assert.equal(zoomed.settings.zoom, true);
  assert.equal(parseSavedNonogram({ version: 1, settings: { zoom: "yes" } }).settings.zoom, false);
  assert.deepEqual(saved.game, game);
  assert.equal(parseNonogramGame({ ...game, size: 5 }), undefined);
  assert.equal(parseNonogramGame({ ...game, marks: game.marks.slice(1) }), undefined);
  assert.equal(parseNonogramGame({ ...game, givens: [0, 0] }), undefined);
  assert.deepEqual(parseNonogramGame({ ...game, history: [[9]] })?.history, []);
  assert.equal(parseSavedNonogram(undefined).game, undefined);
});
