import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAGES_LEVELS,
  cageLabel,
  cageTuples,
  generateCages,
  latinSquare,
  linesOf,
  meetsTarget,
  partition,
  solveCages,
} from "./logic";
import {
  applyHint,
  clearBoard,
  enterNumber,
  eraseCell,
  findConflicts,
  givenCells,
  hintTarget,
  newCages,
  numberCounts,
  toggleNote,
  undo,
} from "./state";
import { parseCagesGame, parseSavedCages } from "./storage";
import { createRng } from "../../lib/rng";
import type { Cage } from "../../types/cages";

/** Independent brute force: counts solutions, stopping at 2. */
function countSolutions(n: number, cages: Cage[]): number {
  const cageOf: number[] = [];
  cages.forEach((cage, i) => cage.cells.forEach((cell) => (cageOf[cell] = i)));
  const grid = Array(n * n).fill(0);
  let found = 0;
  const go = (cell: number) => {
    if (found > 1) return;
    if (cell === n * n) {
      found++;
      return;
    }
    const r = Math.floor(cell / n);
    const c = cell % n;
    for (let v = 1; v <= n; v++) {
      let clash = false;
      for (let k = 0; k < n && !clash; k++) clash = grid[r * n + k] === v || grid[k * n + c] === v;
      if (clash) continue;
      grid[cell] = v;
      const cage = cages[cageOf[cell]];
      const values = cage.cells.map((x) => grid[x]);
      if (!values.every(Boolean) || meetsTarget(cage.op, cage.target, values)) go(cell + 1);
      grid[cell] = 0;
    }
  };
  go(0);
  return found;
}

test("targets and labels", () => {
  assert.ok(meetsTarget("+", 7, [3, 4]));
  assert.ok(meetsTarget("×", 24, [2, 3, 4]));
  assert.ok(meetsTarget("-", 2, [1, 3]) && meetsTarget("-", 2, [3, 1]));
  assert.ok(meetsTarget("÷", 3, [6, 2]) && meetsTarget("÷", 3, [2, 6]));
  assert.ok(!meetsTarget("÷", 2, [5, 2]));
  assert.ok(meetsTarget("=", 4, [4]));
  assert.equal(cageLabel({ cells: [0, 1], op: "-", target: 2 }), "2−");
  assert.equal(cageLabel({ cells: [0], op: "=", target: 3 }), "3");
  assert.equal(cageLabel({ cells: [0, 1, 2], op: "×", target: 12 }), "12×");
});

test("Latin squares and partitions cover the grid properly", () => {
  const rng = createRng(4);
  for (const n of [4, 5, 6]) {
    const square = latinSquare(n, rng);
    for (const line of linesOf(n)) assert.equal(new Set(line.map((cell) => square[cell])).size, n);
    const groups = partition(n, CAGES_LEVELS.hard.weights, rng);
    assert.deepEqual(groups.flat().sort((a, b) => a - b), [...Array(n * n).keys()]);
    assert.ok(groups.filter((g) => g.length === 1).length <= Math.max(1, Math.floor(n / 3)) + 1);
  }
});

test("cage fillings respect rows and columns inside the cage", () => {
  // An L-shaped 3-cell cage on a 4×4: cells 0 and 1 share a row, 0 and 4 a column.
  const fills = cageTuples({ cells: [0, 1, 4], op: "+", target: 6 }, 4);
  assert.ok(fills.length > 0);
  for (const [a, b, c] of fills) {
    assert.equal(a + b + c, 6);
    assert.notEqual(a, b);
    assert.notEqual(a, c);
  }
  // b and c are in different rows and columns, so they may be equal.
  assert.ok(fills.some(([, b, c]) => b === c));
});

test("every puzzle has exactly one solution, found by logic", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    const level = CAGES_LEVELS[difficulty];
    for (let seed = 1; seed <= (difficulty === "hard" ? 12 : 30); seed++) {
      const puzzle = generateCages(difficulty, seed * 31);
      assert.equal(puzzle.size, level.size);
      const result = solveCages(puzzle.size, puzzle.cages, level.advanced);
      assert.ok(result.solved, `${difficulty} ${seed} solvable by logic`);
      assert.deepEqual(result.grid, puzzle.solution);
      assert.equal(countSolutions(puzzle.size, puzzle.cages), 1, `${difficulty} ${seed} unique`);
      for (const cage of puzzle.cages) {
        assert.ok(level.ops.includes(cage.op) || cage.op === "=");
        assert.ok(meetsTarget(cage.op, cage.target, cage.cells.map((c) => puzzle.solution[c])));
      }
    }
  }
});

test("easy needs only the basic steps; hard needs the line steps", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const easy = generateCages("easy", seed);
    assert.ok(solveCages(easy.size, easy.cages, false).solved);
  }
  for (let seed = 1; seed <= 6; seed++) {
    const hard = generateCages("hard", seed);
    assert.ok(!solveCages(hard.size, hard.cages, false).solved, "basic steps alone get stuck");
  }
});

test("the same seed gives the same puzzle", () => {
  assert.deepEqual(generateCages("medium", 99), generateCages("medium", 99));
  assert.notDeepEqual(generateCages("medium", 99).cages, generateCages("medium", 100).cages);
});

test("playing: entering, notes, erasing, undo, clear, conflicts, hints, solving", () => {
  let game = newCages("easy", 5);
  const givens = givenCells(game);
  for (const cell of givens) assert.equal(game.entries[cell], game.solution[cell]);
  const free = [...game.entries.keys()].filter((cell) => !givens.has(cell));
  const [a, b] = free;
  // Given cells can't be changed.
  if (givens.size) assert.equal(enterNumber(game, [...givens][0], 1), game);

  game = toggleNote(game, a, 2);
  assert.equal(game.notes[a], 1 << 2);
  game = enterNumber(game, a, game.solution[a]);
  assert.equal(game.entries[a], game.solution[a]);
  assert.equal(game.notes[a], 0, "a number replaces the notes");
  // Entering the same number again clears it; undo brings it back.
  game = enterNumber(game, a, game.solution[a]);
  assert.equal(game.entries[a], 0);
  game = undo(game);
  assert.equal(game.entries[a], game.solution[a]);
  assert.equal(enterNumber(game, b, 9), game, "numbers above the size are ignored");

  // A repeated number in a row is a conflict.
  const rowMate = free.find((cell) => cell !== a && Math.floor(cell / 4) === Math.floor(a / 4));
  if (rowMate !== undefined) {
    const clash = enterNumber(game, rowMate, game.solution[a]);
    assert.ok(findConflicts(clash).cells.has(rowMate));
  }
  // A full cage that misses its target is a conflict too.
  const cage = game.cages.findIndex((c) => c.cells.length >= 2);
  let wrong = game;
  for (const cell of game.cages[cage].cells) wrong = enterNumber(wrong, cell, (game.solution[cell] % 4) + 1);
  const conflicts = findConflicts(wrong);
  if (!game.cages[cage].cells.every((cell) => wrong.entries[cell] === game.solution[cell]))
    assert.ok(conflicts.cages.has(cage) || conflicts.cells.size > 0);

  game = eraseCell(game, a);
  assert.equal(game.entries[a], 0);
  game = clearBoard(enterNumber(game, b, 1));
  assert.ok(free.every((cell) => game.entries[cell] === 0));
  assert.ok([...givens].every((cell) => game.entries[cell] === game.solution[cell]), "clear keeps givens");

  // Hints fix the selected cell, then wrong numbers, then fill the most finished cage.
  game = enterNumber(game, b, (game.solution[b] % 4) + 1);
  assert.equal(hintTarget(game, null), b);
  assert.equal(hintTarget(game, a), a);
  game = applyHint(game, b);
  assert.equal(game.entries[b], game.solution[b]);
  assert.equal(game.hints, 1);
  while (game.status === "playing") game = applyHint(game, hintTarget(game, null));
  assert.equal(game.status, "solved");
  assert.deepEqual(numberCounts(game).slice(1), [4, 4, 4, 4]);
  assert.equal(enterNumber(game, a, 1), game, "a solved puzzle is finished");
});

test("saved games are validated", () => {
  const game = enterNumber(newCages("medium", 8), 0, 1);
  assert.deepEqual(parseCagesGame(JSON.parse(JSON.stringify(game))), game);
  const broken = (patch: object) => parseCagesGame({ ...game, ...patch });
  assert.equal(broken({ size: 4 }), undefined);
  assert.equal(broken({ entries: game.entries.slice(1) }), undefined);
  assert.equal(broken({ solution: game.solution.map(() => 1) }), undefined);
  assert.equal(broken({ cages: game.cages.slice(1) }), undefined, "cages must cover the grid");
  assert.equal(broken({ cages: [{ ...game.cages[0], target: 999 }, ...game.cages.slice(1)] }), undefined);
  const given = game.cages.find((c) => c.op === "=");
  if (given) {
    const entries = [...game.entries];
    entries[given.cells[0]] = 0;
    assert.equal(broken({ entries }), undefined, "given numbers must be in place");
  }
  assert.deepEqual(broken({ history: [{ entries: [1] }] })?.history, [], "bad undo history is dropped");
  const saved = parseSavedCages({ version: 1, settings: { difficulty: "hard", sound: true }, game });
  assert.equal(saved.settings.difficulty, "hard");
  assert.equal(saved.settings.showConflicts, true);
  assert.deepEqual(parseSavedCages(undefined).settings.difficulty, "easy");
});
