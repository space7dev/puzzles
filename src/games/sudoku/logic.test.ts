import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CELLS,
  PEERS,
  UNITS,
  conflicts,
  countSolutions,
  generateSudoku,
  rateSudoku,
  solve,
  solvesWithLogic,
} from "./logic";

const parse = (text: string) =>
  [...text.replace(/\s/g, "")].map((ch) => (ch === "." ? 0 : Number(ch)));

test("board geometry: 27 units of 9 and 20 peers per cell", () => {
  assert.equal(UNITS.length, 27);
  assert.ok(UNITS.every((unit) => new Set(unit).size === 9));
  assert.ok(PEERS.every((peers) => peers.length === 20));
  assert.deepEqual(
    [...PEERS[0]].sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 18, 19, 20, 27, 36, 45, 54, 63, 72],
  );
});

test("solver finds the unique solution of a known puzzle", () => {
  const puzzle = parse(`
    53..7.... 6..195... .98....6. 8...6...3 4..8.3..1
    7...2...6 .6....28. ...419..5 ....8..79`);
  const { count, solution } = solve(puzzle);
  assert.equal(count, 1);
  assert.equal(
    solution!.join(""),
    "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
  );
  assert.equal(solvesWithLogic(puzzle, 1), true);
});

test("solver detects multiple solutions and contradictions", () => {
  assert.equal(countSolutions(Array(CELLS).fill(0)), 2);
  const broken = Array(CELLS).fill(0);
  broken[0] = broken[1] = 5; // two 5s in a row
  assert.equal(countSolutions(broken), 0);
  assert.deepEqual([...conflicts(broken)].sort(), [0, 1]);
});

test("generated puzzles: valid, unique, and match their difficulty", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const)
    for (let seed = 1; seed <= 25; seed++) {
      const { puzzle, solution } = generateSudoku(difficulty, seed * 977);
      assert.equal(conflicts(solution).size, 0);
      assert.ok(solution.every((d) => d >= 1 && d <= 9));
      assert.ok(puzzle.every((d, cell) => d === 0 || d === solution[cell]));
      assert.equal(countSolutions(puzzle), 1, `${difficulty} #${seed} unique`);
      // Clues are removed in symmetric pairs.
      assert.ok(puzzle.every((d, cell) => !d === !puzzle[CELLS - 1 - cell]));
      const clues = puzzle.filter(Boolean).length;
      const rating = rateSudoku(puzzle);
      if (difficulty === "easy") {
        assert.equal(rating, "singles");
        assert.ok(clues >= 36, `easy has ${clues} clues`);
      } else if (difficulty === "medium") assert.equal(rating, "singles");
      else assert.equal(rating, "advanced", `hard #${seed} needs techniques`);
    }
});

test("generation is deterministic for a seed", () => {
  assert.deepEqual(generateSudoku("medium", 42), generateSudoku("medium", 42));
  assert.notDeepEqual(
    generateSudoku("medium", 42).puzzle,
    generateSudoku("medium", 43).puzzle,
  );
});
