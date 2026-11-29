import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HISTORY_LIMIT,
  applyHint,
  clearBoard,
  digitCounts,
  enterDigit,
  eraseCell,
  hintTarget,
  newGame,
  tick,
  toggleNote,
  undo,
  valuesOf,
} from "./state";
import { PEERS } from "./logic";
import { parseGame, parseSavedSudoku } from "./storage";

const game = newGame("medium", 7);
const empty = game.puzzle.findIndex((v) => !v);
const given = game.puzzle.findIndex(Boolean);

test("entering, toggling off, and protecting given cells", () => {
  const entered = enterDigit(game, empty, 5);
  assert.equal(entered.entries[empty], 5);
  assert.equal(entered.moves, 1);
  assert.equal(entered.history.length, 1);
  assert.equal(enterDigit(entered, empty, 5).entries[empty], 0);
  assert.equal(enterDigit(game, given, 5), game);
  assert.equal(enterDigit(game, empty, 0), game);
});

test("notes toggle, and placing a digit clears it from peers' notes", () => {
  const peer = PEERS[empty].find((cell) => !game.puzzle[cell])!;
  let state = toggleNote(game, peer, 4);
  state = toggleNote(state, peer, 6);
  state = toggleNote(state, empty, 4);
  assert.equal(state.notes[peer], (1 << 4) | (1 << 6));
  state = enterDigit(state, empty, 4);
  assert.equal(state.notes[empty], 0);
  assert.equal(state.notes[peer], 1 << 6);
  // Notes can't be added to a filled cell.
  assert.equal(toggleNote(state, empty, 2), state);
});

test("erase, clear and undo restore earlier boards", () => {
  const a = enterDigit(game, empty, 3);
  const b = eraseCell(a, empty);
  assert.equal(b.entries[empty], 0);
  assert.equal(eraseCell(b, empty), b);
  const cleared = clearBoard(a);
  assert.ok(cleared.entries.every((v) => !v));
  assert.deepEqual(undo(cleared).entries, a.entries);
  assert.deepEqual(undo(undo(cleared)).entries, game.entries);
  assert.equal(undo(game), game);
});

test("undo history is bounded", () => {
  let state = game;
  for (let i = 0; i < HISTORY_LIMIT + 50; i++)
    state = enterDigit(state, empty, (i % 9) + 1);
  assert.equal(state.history.length, HISTORY_LIMIT);
});

test("hints: selected cell first, then wrong entries, then easiest cell", () => {
  assert.equal(hintTarget(game, empty), empty);
  const wrongDigit = (game.solution[empty] % 9) + 1;
  const wrong = enterDigit(game, empty, wrongDigit);
  assert.equal(hintTarget(wrong, null), empty);
  const auto = hintTarget(game, given);
  assert.ok(auto >= 0 && !game.puzzle[auto]);
  const hinted = applyHint(wrong, empty);
  assert.equal(hinted.entries[empty], game.solution[empty]);
  assert.equal(hinted.hints, 1);
  assert.equal(applyHint(hinted, empty), hinted);
});

test("filling the solution solves the game and stops the timer", () => {
  let state = game;
  game.puzzle.forEach((v, cell) => {
    if (!v) state = enterDigit(state, cell, game.solution[cell]);
  });
  assert.equal(state.status, "solved");
  assert.deepEqual(valuesOf(state), game.solution);
  assert.equal(tick(state), state);
  assert.equal(enterDigit(state, empty, 1), state);
  assert.equal(digitCounts(valuesOf(state))[0], 0);
  assert.equal(tick(game).elapsed, 1);
});

test("saved games are validated before use", () => {
  const saved = { version: 1, settings: { difficulty: "hard" }, game };
  const parsed = parseSavedSudoku(saved);
  assert.equal(parsed.settings.difficulty, "hard");
  assert.equal(parsed.settings.showConflicts, true);
  assert.deepEqual(parsed.game, game);
  // Unknown versions and damaged boards fall back safely.
  assert.equal(parseSavedSudoku({ version: 2, game }).game, undefined);
  assert.equal(parseSavedSudoku(undefined).game, undefined);
  assert.equal(parseGame({ ...game, entries: game.entries.slice(1) }), undefined);
  const overwritten = [...game.entries];
  overwritten[given] = 1;
  assert.equal(parseGame({ ...game, entries: overwritten }), undefined);
  const badSolution = [...game.solution];
  badSolution[0] = badSolution[1];
  assert.equal(parseGame({ ...game, solution: badSolution }), undefined);
  // A damaged undo history is dropped, keeping the game.
  const kept = parseGame({ ...game, history: [{ entries: [1] }] });
  assert.deepEqual(kept?.history, []);
});
