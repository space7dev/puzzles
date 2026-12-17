// Browser check for the home screen and Sudoku. Needs `npm run dev` running.
// APP_URL overrides the default http://localhost:5173.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
fs.mkdirSync("output/checks", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
const state = () =>
  page.evaluate(() => JSON.parse(window.render_game_to_text()));
const ready = () =>
  page.waitForFunction(() => {
    try {
      const s = JSON.parse(window.render_game_to_text());
      return s.game === "sudoku" && !s.preparing && s.puzzle;
    } catch {
      return false;
    }
  });
const cell = (index) =>
  page.locator(".sudoku-cell").nth(index);
const peersOf = (i) =>
  [...Array(81).keys()].filter(
    (j) =>
      j !== i &&
      (Math.floor(j / 9) === Math.floor(i / 9) ||
        j % 9 === i % 9 ||
        (Math.floor(j / 27) === Math.floor(i / 27) &&
          Math.floor((j % 9) / 3) === Math.floor((i % 9) / 3))),
  );

// Home screen lists every game and links to it.
await page.goto(BASE);
await page.locator(".game-card", { hasText: "Sudoku" }).waitFor();
assert.equal(await page.locator(".game-card").count(), 13);
await page.screenshot({ path: "output/checks/hub.png", fullPage: true });
await page.locator(".game-card", { hasText: "Sudoku" }).click();
assert.ok(page.url().endsWith("#/sudoku"));
await ready();
assert.equal(await page.title(), "Sudoku — Piece by Piece");

let s = await state();
assert.equal(s.status, "playing");
assert.equal(s.difficulty, "medium");
const empties = s.puzzle.flatMap((v, i) => (v ? [] : [i]));
// One tab stop for the whole grid (cell 0 until something is selected).
assert.equal(await page.locator('.sudoku-cell[tabindex="0"]').count(), 1);
assert.equal(await cell(0).getAttribute("tabindex"), "0");

// Conflicts: a digit already in the cell's row/column/box is highlighted.
const target = empties[0];
const clash = s.puzzle[peersOf(target).find((j) => s.puzzle[j])];
await cell(target).click();
await page.keyboard.press(String(clash));
assert.equal((await state()).entries[target], clash);
assert.ok((await cell(target).getAttribute("class")).includes("conflict"));
await page.getByRole("switch", { name: "Show conflicts" }).click();
assert.ok(!(await cell(target).getAttribute("class")).includes("conflict"));
await page.getByRole("switch", { name: "Show conflicts" }).click();
await page.keyboard.press("Backspace");
assert.equal((await state()).entries[target], 0);

// Undo with Ctrl+Z brings the erased digit back; undo again clears it.
await page.keyboard.press("Control+z");
assert.equal((await state()).entries[target], clash);
await page.getByRole("button", { name: "Undo" }).click();
assert.equal((await state()).entries[target], 0);

// Notes mode pencils in candidates; N toggles it.
await cell(target).click();
await page.keyboard.press("n");
await page.keyboard.press("1");
await page.keyboard.press("2");
assert.equal((await state()).notes[target], (1 << 1) | (1 << 2));
assert.match(await cell(target).getAttribute("aria-label"), /notes 1 2/);
await page.getByRole("button", { name: "Notes on" }).click();
assert.equal((await state()).notesMode, false);

// Arrow keys move the selection, clamped at the edges.
await cell(0).click();
await page.keyboard.press("ArrowRight");
await page.keyboard.press("ArrowDown");
assert.equal((await state()).selected, 10);
await page.keyboard.press("ArrowUp");
await page.keyboard.press("ArrowUp");
assert.equal((await state()).selected, 1);
// Ctrl/Cmd shortcuts are left to the browser (Ctrl+1 must not enter a digit).
await cell(target).click();
await page.keyboard.press("Control+1");
assert.equal((await state()).entries[target], 0);

// A hint fills the selected empty cell with the right digit.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.entries[target], s.solution[target]);
assert.equal(s.hints, 1);
await page.screenshot({ path: "output/checks/sudoku.png", fullPage: true });

// Progress survives a reload.
await page.waitForTimeout(1200);
s = await state();
await page.reload();
await ready();
const restored = await state();
assert.deepEqual(restored.entries, s.entries);
assert.equal(restored.seed, s.seed);
assert.equal(restored.hints, 1);
assert.ok(restored.elapsed >= 1);

// Help shows Sudoku's own instructions.
await page.getByRole("button", { name: "How to play" }).click();
await page.getByRole("dialog").getByText("Nine rows. Nine columns.").waitFor();
await page.keyboard.press("Escape");
assert.equal(await page.getByRole("dialog").count(), 0);

// Solve the rest through the number pad.
for (const i of empties) {
  const now = await state();
  if (now.entries[i] === now.solution[i]) continue;
  await cell(i).click();
  await page
    .getByRole("button", { name: new RegExp(`^Enter ${now.solution[i]},`) })
    .click();
}
s = await state();
assert.equal(s.status, "solved");
await page.getByText("Solved!", { exact: true }).waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
const elapsed = s.elapsed;
await page.waitForTimeout(1200);
assert.equal((await state()).elapsed, elapsed, "timer stops when solved");
await page.waitForTimeout(800);
await page.screenshot({ path: "output/checks/sudoku-solved.png", fullPage: true });

// A new hard puzzle from the completion button and the difficulty menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.locator(".completion-actions").getByRole("button", { name: /New puzzle/ }).click();
await ready();
s = await state();
assert.equal(s.difficulty, "hard");
assert.equal(s.status, "playing");
assert.equal(s.hints, 0);

// The home screen shows Sudoku in progress.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(
  await page.locator(".game-card", { hasText: "Sudoku" }).innerText(),
  /In progress/,
);

// Mobile layout in the light theme: no sideways scrolling.
await page.goto(`${BASE}/#/sudoku`);
await ready();
await page.getByRole("button", { name: "Switch to light theme" }).click();
await page.setViewportSize({ width: 360, height: 800 });
await page.waitForTimeout(300);
await page.screenshot({ path: "output/checks/sudoku-mobile-light.png", fullPage: true });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.goto(BASE);
await page.screenshot({ path: "output/checks/hub-mobile-light.png", fullPage: true });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
assert.deepEqual(errors, []);

// Blocked storage: still playable, with a notice.
const blocked = await browser.newPage();
await blocked.addInitScript(() => {
  indexedDB.open = () => {
    throw new Error("Blocked");
  };
});
await blocked.goto(`${BASE}/#/sudoku`);
await blocked
  .getByText("Saving unavailable. Keep this tab open to keep your progress.")
  .waitFor();
await blocked.locator(".sudoku-cell:not(.given)").first().waitFor();
assert.equal(await blocked.locator(".sudoku-cell").count(), 81);
await blocked.goto(BASE);
assert.equal(await blocked.locator(".game-card").count(), 13);

console.log(
  "PASS: home screen, routing, conflicts, erase, undo, notes, arrows, hint, reload, help, full solve, new hard puzzle, progress badge, mobile light theme, blocked storage; no browser errors.",
);
await browser.close();
