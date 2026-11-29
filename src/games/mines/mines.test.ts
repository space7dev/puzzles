import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MINES_LEVELS,
  adjacentCounts,
  generateMines,
  neighbors,
  solvesWithoutGuessing,
} from "./logic";
import { flagsLeft, newBoard, reveal, tick, toggleFlag, undoMistake } from "./state";
import { parseMinesGame, parseSavedMines } from "./storage";

test("neighbours and counts on a small board", () => {
  assert.deepEqual(neighbors(0, 3).sort(), [1, 3, 4]);
  assert.equal(neighbors(4, 3).length, 8);
  const mines = [true, false, false, false, false, false, false, false, true];
  assert.deepEqual(adjacentCounts(mines, 3), [0, 1, 0, 1, 2, 1, 0, 1, 0]);
});

test("generated boards: right mine count, safe start, solvable without guessing", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    const config = MINES_LEVELS[difficulty];
    for (let seed = 1; seed <= 40; seed++) {
      const first = (seed * 31) % (config.size * config.size);
      const mines = generateMines(config, first, seed);
      assert.equal(mines.filter(Boolean).length, config.mines);
      assert.ok(!mines[first] && neighbors(first, config.size).every((n) => !mines[n]));
      assert.ok(solvesWithoutGuessing(mines, config.size, first));
    }
  }
  assert.deepEqual(
    generateMines(MINES_LEVELS.easy, 40, 5),
    generateMines(MINES_LEVELS.easy, 40, 5),
  );
});

test("the solver refuses boards that need a guess", () => {
  // 2×2 board, one mine at the top-left. Tapping the bottom-right shows a
  // "1" touching all three hidden cells: finding the mine is a 1-in-3 guess.
  assert.equal(solvesWithoutGuessing([true, false, false, false], 2, 3), false);
  // Same board on 3×3: the first tap opens an area whose numbers pin it down.
  const mines = Array(9).fill(false);
  mines[0] = true;
  assert.equal(solvesWithoutGuessing(mines, 3, 8), true);
});

test("first reveal places mines and opens an area; win flags every mine", () => {
  let game = newBoard("easy", 99);
  assert.equal(game.status, "ready");
  assert.equal(toggleFlag(game, 0), game, "no flags before the first tap");
  game = reveal(game, 40);
  assert.equal(game.status, "playing");
  assert.ok(game.mines && !game.mines[40]);
  assert.ok(game.revealed.filter(Boolean).length > 1);
  const mines = game.mines!;
  for (let cell = 0; cell < mines.length; cell++)
    if (!mines[cell]) game = reveal(game, cell);
  assert.equal(game.status, "won");
  assert.deepEqual(game.flagged, mines);
  assert.equal(flagsLeft(game), 0);
  assert.equal(tick(game), game);
});

test("flags block reveals; chording reveals neighbours; undo a mistake", () => {
  let game = reveal(newBoard("medium", 7), 0);
  const mines = game.mines!;
  const mine = mines.findIndex(Boolean);
  // A flagged cell can't be revealed.
  game = toggleFlag(game, mine);
  assert.equal(reveal(game, mine), game);
  game = toggleFlag(game, mine);
  // Revealing a mine loses; undo restores the board and counts a mistake.
  const before = game;
  const lost = reveal(game, mine);
  assert.equal(lost.status, "lost");
  assert.equal(lost.exploded, mine);
  const back = undoMistake(lost);
  assert.equal(back.status, "playing");
  assert.deepEqual(back.revealed, before.revealed);
  assert.equal(back.mistakes, 1);
  // Chord: flag all mines around a revealed number, then reveal it.
  const counts = adjacentCounts(mines, game.size);
  const number = game.revealed.findIndex(
    (r, cell) => r && counts[cell] > 0 &&
      neighbors(cell, game.size).some((n) => !game.revealed[n] && !mines[n]),
  );
  if (number >= 0) {
    let flagged = back;
    for (const n of neighbors(number, game.size))
      if (mines[n]) flagged = toggleFlag(flagged, n);
    const chorded = reveal(flagged, number);
    assert.ok(
      neighbors(number, game.size).every((n) => mines[n] || chorded.revealed[n]),
    );
  }
});

test("saved boards are validated", () => {
  const game = reveal(newBoard("easy", 3), 10);
  const saved = parseSavedMines({ version: 1, settings: { difficulty: "hard" }, game });
  assert.equal(saved.settings.difficulty, "hard");
  assert.deepEqual(saved.game, game);
  assert.deepEqual(parseMinesGame(newBoard("easy", 3)), newBoard("easy", 3));
  assert.equal(parseMinesGame({ ...game, size: 10 }), undefined);
  assert.equal(parseMinesGame({ ...game, mines: game.mines!.map(() => false) }), undefined);
  assert.equal(parseMinesGame({ ...game, status: "lost" }), undefined);
  assert.equal(parseSavedMines({ version: 9 }).game, undefined);
});
