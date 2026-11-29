import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DOWN,
  LEFT,
  PIPE_SIZES,
  RIGHT,
  UP,
  connectedFrom,
  currentMasks,
  distinctTurns,
  generatePipes,
  hasNoLeaks,
  isConnected,
  rotateMask,
} from "./logic";
import { applyHint, hintTarget, isAligned, masksOf, newPipes, rotate, tick, toggleLock, undo } from "./state";
import { parsePipesGame, parseSavedPipes } from "./storage";

test("rotation moves connections clockwise", () => {
  assert.equal(rotateMask(UP, 1), RIGHT);
  assert.equal(rotateMask(LEFT, 1), UP);
  assert.equal(rotateMask(UP | RIGHT, 2), DOWN | LEFT);
  assert.equal(rotateMask(UP | DOWN, 1), LEFT | RIGHT);
  assert.equal(rotateMask(UP, -1), LEFT);
  assert.equal(distinctTurns(UP | DOWN), 2);
  assert.equal(distinctTurns(15), 1);
  assert.equal(distinctTurns(UP | RIGHT), 4);
});

test("connection and leak checks on a tiny board", () => {
  // 2×1 effectively: on a 2×2 board, a U-shape plus one leak.
  const size = 2;
  const solved = [RIGHT | DOWN, LEFT | DOWN, UP, UP]; // 0-1, 0-2, 1-3
  assert.ok(isConnected(solved, size, 0));
  const leaky = [RIGHT | DOWN, LEFT | DOWN, UP, UP | RIGHT];
  assert.equal(hasNoLeaks(leaky, size), false);
  const split = [RIGHT, LEFT, DOWN, UP];
  assert.equal(connectedFrom(split, size, 0).size, 2);
});

test("generated networks are complete trees and start unsolved", () => {
  for (const size of Object.values(PIPE_SIZES))
    for (let seed = 1; seed <= 40; seed++) {
      const { pipes, rotations, source } = generatePipes(size, seed);
      assert.ok(isConnected(pipes, size, source), "solution orientation works");
      const ends = pipes.reduce((sum, m) => sum + [UP, RIGHT, DOWN, LEFT].filter((d) => m & d).length, 0);
      assert.equal(ends, 2 * (size * size - 1), "a tree has n-1 links");
      assert.equal(isConnected(currentMasks(pipes, rotations), size, source), false);
    }
  assert.deepEqual(generatePipes(7, 3), generatePipes(7, 3));
});

test("rotate, lock, undo", () => {
  const game = newPipes("easy", 5);
  const cell = game.pipes.findIndex((m) => distinctTurns(m) === 4);
  const turned = rotate(game, cell);
  assert.equal(turned.rotations[cell], (game.rotations[cell] + 1) % 4);
  assert.equal(turned.history.length, 1);
  assert.deepEqual(undo(turned).rotations, game.rotations);
  assert.equal(rotate(game, cell, -1).rotations[cell], (game.rotations[cell] + 3) % 4);
  const locked = toggleLock(game, cell);
  assert.equal(rotate(locked, cell), locked);
  assert.equal(toggleLock(locked, cell).locked[cell], false);
});

test("hints align and lock tiles until the network is complete", () => {
  let game = newPipes("medium", 9);
  for (let i = 0; i < 100 && game.status === "playing"; i++) {
    const reached = connectedFrom(masksOf(game), game.size, game.source);
    const cell = hintTarget(game, reached);
    game = applyHint(game, cell);
    assert.ok(isAligned(game, cell) && game.locked[cell]);
  }
  assert.equal(game.status, "solved");
  assert.equal(tick(game), game);
  assert.equal(rotate(game, 0), game);
});

test("solving by turning every tile to its solution orientation", () => {
  let game = newPipes("hard", 4);
  game.pipes.forEach((_, cell) => {
    while (game.status === "playing" && !isAligned(game, cell)) game = rotate(game, cell);
  });
  assert.equal(game.status, "solved");
});

test("saved boards are validated", () => {
  const game = rotate(newPipes("easy", 2), 0);
  const saved = parseSavedPipes({ version: 1, settings: { difficulty: "hard" }, game });
  assert.equal(saved.settings.difficulty, "hard");
  assert.deepEqual(saved.game, game);
  assert.equal(parsePipesGame({ ...game, size: 7 }), undefined);
  assert.equal(parsePipesGame({ ...game, pipes: game.pipes.map(() => 0) }), undefined);
  assert.equal(parsePipesGame({ ...game, rotations: game.rotations.map(() => 7) }), undefined);
  assert.deepEqual(parsePipesGame({ ...game, history: [{ cell: 0, turn: 2 }] })?.history, []);
  assert.equal(parseSavedPipes(null).game, undefined);
});
