import { test } from "node:test";
import assert from "node:assert/strict";
import { WORDS_LEVELS, generateWordSearch, lineCells, occurrences, snapSelection } from "./logic";
import { wordThemes } from "./themes";
import { hint, matchSelection, newWordSearch, select, tick } from "./state";
import { parseSavedWords, parseWordsGame } from "./storage";

test("themes are clean: A–Z words, 3–10 letters, no duplicates", () => {
  for (const theme of wordThemes) {
    assert.ok(theme.words.length >= 15, theme.id);
    assert.equal(new Set(theme.words).size, theme.words.length, theme.id);
    for (const word of theme.words) assert.match(word, /^[A-Z]{3,10}$/, word);
  }
});

test("lines and snapping", () => {
  assert.deepEqual(lineCells(0, [0, 1], 3, 5), [0, 1, 2]);
  assert.deepEqual(lineCells(0, [1, 1], 3, 5), [0, 6, 12]);
  assert.equal(lineCells(3, [0, 1], 3, 5), null);
  assert.deepEqual(snapSelection(0, 2, 5), [0, 1, 2]); // along a row
  // (2 down, 1 right) is closer to the diagonal than to straight down.
  assert.deepEqual(snapSelection(0, 11, 5), [0, 6, 12]);
  assert.deepEqual(snapSelection(12, 12, 5), [12]);
  assert.deepEqual(snapSelection(12, 2, 5), [12, 7, 2]); // straight up
});

test("every word is placed exactly once and spelled on the grid", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const)
    for (const theme of wordThemes)
      for (let seed = 1; seed <= 6; seed++) {
        const puzzle = generateWordSearch(difficulty, theme.id, seed);
        const level = WORDS_LEVELS[difficulty];
        assert.equal(puzzle.words.length, level.count, `${difficulty} ${theme.id}`);
        assert.equal(puzzle.letters.length, level.size ** 2);
        assert.ok(puzzle.letters.every((l) => /^[A-Z]$/.test(l)));
        for (const { word, cells } of puzzle.words) {
          assert.equal(cells.map((c) => puzzle.letters[c]).join(""), word);
          assert.equal(occurrences(puzzle.letters, puzzle.size, word), 1, word);
        }
      }
  assert.deepEqual(generateWordSearch("hard", "sea", 8), generateWordSearch("hard", "sea", 8));
});

test("easy puzzles only run left-to-right and top-to-bottom", () => {
  for (let seed = 1; seed <= 20; seed++)
    for (const { cells } of generateWordSearch("easy", null, seed).words) {
      const step = cells[1] - cells[0];
      assert.ok(step === 1 || step === 8, `step ${step}`);
    }
});

test("selecting words, either direction; hints; solving", () => {
  let game = newWordSearch("medium", "garden", 3);
  assert.equal(game.themeName, "In the garden");
  const first = game.words[0];
  assert.equal(matchSelection(game, first.cells.slice(0, -1)), -1, "partial doesn't count");
  game = select(game, [...first.cells].reverse());
  assert.deepEqual(game.found, [0]);
  assert.equal(select(game, first.cells), game, "can't find twice");
  const hinted = hint(game);
  assert.equal(hinted.hints, 1);
  assert.equal(hinted.hinted[0], game.words[1].cells[0]);
  for (const word of game.words) game = select(game, word.cells);
  assert.equal(game.status, "solved");
  assert.equal(tick(game), game);
});

test("saved puzzles are validated", () => {
  const game = select(newWordSearch("hard", "any", 5), []);
  const saved = parseSavedWords({ version: 1, settings: { theme: "sky", difficulty: "medium" }, game });
  assert.equal(saved.settings.theme, "sky");
  assert.deepEqual(saved.game, game);
  assert.equal(parseSavedWords({ version: 1, settings: { theme: "nope" } }).settings.theme, "any");
  const moved = { ...game, words: [{ ...game.words[0], cells: game.words[1].cells }, ...game.words.slice(1)] };
  assert.equal(parseWordsGame(moved), undefined, "word must be spelled by its cells");
  assert.equal(parseWordsGame({ ...game, letters: game.letters.slice(1) }), undefined);
  assert.equal(parseWordsGame({ ...game, found: [99] }), undefined);
});
