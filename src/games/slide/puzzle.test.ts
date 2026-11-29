import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isSolved,
  moveTile,
  neighbors,
  shuffleTiles,
  solvedTiles,
} from "./puzzle";
test("moves only adjacent tiles and completes a nearly solved board", () => {
  const solved = solvedTiles(3);
  assert.equal(moveTile(solved, 0, 3), null);
  assert.deepEqual(neighbors(3, 3).sort(), [0, 4, 6]);
  const moved = moveTile(solved, 7, 3)!;
  assert.equal(isSolved(moved), false);
  assert.equal(isSolved(moveTile(moved, 8, 3)!), true);
  assert.equal(solved[8], 0);
});
test("all grid sizes produce valid, shuffled, solvable permutations", () => {
  for (const size of [3, 4, 5, 6])
    for (const difficulty of ["easy", "medium", "hard"] as const)
      for (let run = 0; run < 50; run++) {
        const tiles = shuffleTiles(size, difficulty);
        assert.equal(new Set(tiles).size, size * size);
        assert.equal(isSolved(tiles), false);
        if (difficulty === "easy") {
          const distance = tiles.reduce(
            (sum, tile, index) =>
              tile === 0
                ? sum
                : sum +
                  Math.abs((index % size) - ((tile - 1) % size)) +
                  Math.abs(
                    Math.floor(index / size) - Math.floor((tile - 1) / size),
                  ),
            0,
          );
          assert.ok(
            distance <= size * 2,
            "Easy boards stay within a short solution distance",
          );
        }
        const numbered = tiles.filter(Boolean);
        let inversions = 0;
        numbered.forEach((tile, i) =>
          numbered.slice(i + 1).forEach((other) => {
            if (tile > other) inversions++;
          }),
        );
        const gapRowFromBottom = size - Math.floor(tiles.indexOf(0) / size);
        assert.equal(
          size % 2 ? inversions % 2 : (inversions + gapRowFromBottom) % 2,
          size % 2 ? 0 : 1,
        );
      }
});
