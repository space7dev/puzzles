import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIGHT_LEVELS,
  WALL,
  WHITE,
  generateLight,
  isFullSolution,
  litBy,
  neighbours,
  randomLamps,
  sightLines,
  solveLight,
  symmetricWalls,
  type Square,
} from "./logic";
import { DOT, LAMP, NONE, applyHint, clearAll, cycleMark, hintFor, newLight, setMark, undo, viewOf, whiteToward } from "./state";
import { areValidMarks, parseLightGame, parseSavedLight } from "./storage";
import { createRng } from "../../lib/rng";
import type { LightGameState, LightMark } from "../../types/light";

/** Independent brute force: every set of lamps that never see each other, checked in full (stops at `limit`). */
function bruteForce(board: Square[], n: number, limit = 1000): number {
  const sight = sightLines(board, n);
  const whites = board.flatMap((square, cell) => (square === WHITE ? [cell] : []));
  const chosen: number[] = [];
  let found = 0;
  const walk = (i: number) => {
    if (found >= limit) return;
    if (i === whites.length) {
      if (isFullSolution(board, n, chosen)) found++;
      return;
    }
    walk(i + 1);
    const cell = whites[i];
    if (chosen.some((lamp) => sight[cell].includes(lamp))) return;
    chosen.push(cell);
    walk(i + 1);
    chosen.pop();
  };
  walk(0);
  return found;
}

const W = WHITE;
const X = WALL;
/**
 *   . . .
 *   . 2 .     a 2 in the middle of a 3×3: lamps on two of its sides,
 *   . . .     and every corner must be lit
 */
const SMALL: Square[] = [W, W, W, W, 2, W, W, W, W];

test("lamps light their row and column up to a wall", () => {
  const board: Square[] = [W, W, X, W, W, W, W, W, W];
  const sight = sightLines(board, 3);
  assert.deepEqual([...sight[0]].sort((a, b) => a - b), [0, 1, 3, 6]);
  assert.deepEqual([...sight[4]].sort((a, b) => a - b), [1, 3, 4, 5, 7]);
  assert.deepEqual(sight[2], [], "walls see nothing");
  const lit = litBy(board, 3, [4]);
  assert.deepEqual(lit, [false, true, false, true, true, true, false, true, false]);
});

test("a full answer lights everything, keeps lamps apart and meets every number", () => {
  // Two lamps beside the 2 (the wall keeps them apart), and one more for the far corner.
  assert.equal(isFullSolution(SMALL, 3, [1, 3, 8]), true);
  assert.equal(isFullSolution(SMALL, 3, [1, 3]), false, "corner 8 is dark");
  assert.equal(isFullSolution(SMALL, 3, [1, 7, 3]), false, "the 2 would have three lamps beside it");
  assert.equal(isFullSolution(SMALL, 3, [0, 1]), false, "lamps in the same row see each other");
  assert.equal(isFullSolution(SMALL, 3, [4]), false, "no lamp on a wall");
});

test("the solver agrees with brute force on random small boards", () => {
  const rng = createRng(5);
  let several = 0;
  let none = 0;
  for (let i = 0; i < 150; i++) {
    const n = 4 + Math.floor(rng() * 2);
    const board = symmetricWalls(n, 0.25, rng);
    const lamps = new Set(randomLamps(board, n, rng));
    // Real numbers on some walls, and the odd made-up one, so some boards have no answer or several.
    const numbered = board.map((square, cell) => {
      if (square !== WALL || rng() < 0.4) return square;
      const real = neighbours(cell, n).filter((m) => lamps.has(m)).length;
      return rng() < 0.85 ? real : Math.min(4, real + 1);
    });
    const expected = bruteForce(numbered, n);
    for (const lookahead of [false, true]) {
      const result = solveLight(numbered, n, { limit: 1000, lookahead, budget: 1e6 });
      assert.ok(result.complete);
      assert.equal(result.solutions, expected, JSON.stringify({ n, numbered, lookahead }));
      for (const answer of result.found) assert.ok(isFullSolution(numbered, n, answer));
    }
    if (expected > 1) several++;
    if (expected === 0) none++;
  }
  assert.ok(several > 0 && none > 0, `several ${several}, none ${none}`);
});

test("every level makes boards with one answer that needs no guessing", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    const n = LIGHT_LEVELS[level].size;
    for (let seed = 1; seed <= (level === "hard" ? 4 : 8); seed++) {
      const { size, board, solution } = generateLight(level, seed * 31);
      assert.equal(size, n);
      assert.ok(isFullSolution(board, n, solution));
      // Walls are symmetric under a half turn.
      board.forEach((square, cell) => assert.equal(square === WHITE, board[n * n - 1 - cell] === WHITE));
      const result = solveLight(board, n, { lookahead: level !== "easy" });
      assert.equal(result.solutions, 1);
      assert.equal(result.guessed, false);
      assert.deepEqual(result.found[0], solution);
    }
    assert.deepEqual(generateLight(level, 9), generateLight(level, 9), "same seed, same board");
  }
});

/** The SMALL board as a game. */
function smallGame(): LightGameState {
  const solution = solveLight(SMALL, 3, { limit: 1 }).found[0];
  return {
    difficulty: "easy",
    size: 3,
    seed: 1,
    board: SMALL,
    solution,
    marks: SMALL.map(() => NONE),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

test("a tap cycles lamp, dot, nothing; walls take no marks; undo and clear", () => {
  let game = smallGame();
  game = cycleMark(game, 0);
  assert.equal(game.marks[0], LAMP);
  game = cycleMark(game, 0);
  assert.equal(game.marks[0], DOT);
  game = cycleMark(game, 0);
  assert.equal(game.marks[0], NONE);
  assert.equal(setMark(game, 4, LAMP), game, "the wall can't hold a lamp");
  game = setMark(game, 1, LAMP);
  game = undo(game);
  assert.equal(game.marks[1], NONE);
  game = setMark(game, 1, LAMP);
  game = clearAll(game);
  assert.ok(game.marks.every((mark) => mark === NONE));
  assert.equal(game.moves, 7);
});

test("the board shows lit squares, lamps that clash and how the numbers stand", () => {
  let game = smallGame();
  game = setMark(game, 0, LAMP);
  game = setMark(game, 2, LAMP);
  let view = viewOf(game);
  assert.deepEqual([view.clash[0], view.clash[2]], [true, true], "same row");
  assert.equal(view.litCount, 7);
  assert.equal(view.clues[4], "");
  game = setMark(setMark(game, 0, NONE), 2, NONE);
  for (const side of [1, 3, 5]) game = setMark(game, side, LAMP);
  view = viewOf(game);
  assert.equal(view.clues[4], "over");
});

test("placing the answer solves it; a hint removes a wrong lamp first", () => {
  let game = smallGame();
  const wrong = game.board.findIndex((square, cell) => square === WHITE && !game.solution.includes(cell));
  game = setMark(game, wrong, LAMP);
  assert.equal(hintFor(game), wrong);
  game = applyHint(game);
  assert.equal(game.marks[wrong], NONE);
  assert.equal(game.hints, 1);
  const missing = game.solution[0];
  game = setMark(game, missing, DOT);
  assert.equal(hintFor(game), missing, "a dot where a lamp belongs");
  game = applyHint(game);
  assert.equal(game.marks[missing], LAMP);
  for (const cell of game.solution) game = setMark(game, cell, LAMP);
  assert.equal(game.status, "solved");
  assert.equal(cycleMark(game, 0), game, "nothing changes once solved");
});

test("the keyboard skips walls", () => {
  const game = { ...smallGame(), board: [W, X, W, W, X, W, W, W, W] as Square[] };
  assert.equal(whiteToward(game, 0, 0, 1), 2);
  assert.equal(whiteToward(game, 3, 0, 1), 5);
  assert.equal(whiteToward(game, 2, 0, 1), -1);
  assert.equal(whiteToward(game, 7, -1, 0), -1);
});

test("saves are checked: damaged marks are dropped, a damaged board is rejected", () => {
  const game = newLight("easy", 3);
  const played = setMark(game, game.solution[0], LAMP);
  assert.deepEqual(parseLightGame(JSON.parse(JSON.stringify(played))), played);
  const onWall = played.board.findIndex((square) => square !== WHITE);
  const badMarks = played.marks.map((mark, cell) => (cell === onWall ? 1 : mark)) as LightMark[];
  assert.equal(areValidMarks(badMarks, played.board), false);
  const damaged = parseLightGame({ ...played, marks: badMarks });
  assert.ok(damaged && damaged.marks.every((mark) => mark === NONE));
  assert.equal(parseLightGame({ ...played, solution: played.solution.slice(1) }), undefined);
  assert.equal(parseLightGame({ ...played, board: played.board.map(() => WHITE) }), undefined);
  assert.equal(parseLightGame({ ...played, size: 10 }), undefined);
  const saved = parseSavedLight({ version: 1, settings: { difficulty: "medium", sound: true }, game: played });
  assert.equal(saved.settings.difficulty, "medium");
  assert.deepEqual(saved.game, played);
  assert.deepEqual(parseSavedLight(null).settings, { difficulty: "easy", sound: false });
});
