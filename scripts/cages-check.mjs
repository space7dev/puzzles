// Browser check for Math Cages. Needs `npm run dev` running.
// APP_URL overrides the default http://localhost:5173.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
fs.mkdirSync("output/checks", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
const errors = [];
const watch = (p) => {
  p.on("pageerror", (error) => errors.push(error.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
};
watch(page);
const state = (p = page) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
const ready = (p = page, size) =>
  p.waitForFunction(
    (n) => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.game === "cages" && !s.preparing && s.cages && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 60000 },
  );
const cell = (i, p = page) => p.locator(".cages-cell").nth(i);
const meets = (op, target, values) => {
  if (op === "+") return values.reduce((a, b) => a + b, 0) === target;
  if (op === "×") return values.reduce((a, b) => a * b, 1) === target;
  if (op === "-") return Math.abs(values[0] - values[1]) === target;
  if (op === "÷") return Math.max(...values) / Math.min(...values) === target;
  return values[0] === target;
};

await page.goto(`${BASE}/#/cages`);
await ready();
let s = await state();
assert.equal(s.size, 4);
assert.equal(s.difficulty, "easy");
assert.equal(await page.locator(".cages-cell").count(), 16);
assert.equal(await page.title(), "Math Cages — Piece by Piece");
const labelled = s.cages.filter((c) => c.op !== "=").length;
assert.equal(await page.locator(".cage-label").count(), labelled, "one label per cage (given cells show their number)");
const givens = new Set(s.cages.filter((c) => c.op === "=").map((c) => c.cells[0]));
for (const g of givens) assert.match(await cell(g).getAttribute("class"), /given/);
assert.equal(await page.locator('.cages-cell[tabindex="0"]').count(), 1, "one tab stop for the grid");
const free = [...Array(16).keys()].filter((i) => !givens.has(i));

// Enter a number by keyboard; a repeat in the row is a conflict; Backspace clears.
const a = free[0];
const rowMate = free.find((i) => i !== a && Math.floor(i / 4) === Math.floor(a / 4));
await cell(a).click();
await page.keyboard.press(String(s.solution[a]));
assert.equal((await state()).entries[a], s.solution[a]);
await cell(rowMate).click();
await page.keyboard.press(String(s.solution[a]));
assert.match(await cell(rowMate).getAttribute("class"), /conflict/);
await page.keyboard.press("Backspace");
assert.equal((await state()).entries[rowMate], 0);
await page.keyboard.press("Control+z");
assert.equal((await state()).entries[rowMate], s.solution[a], "undo brings it back");
await page.keyboard.press("Backspace");
await page.keyboard.press("9");
assert.equal((await state()).entries[rowMate], 0, "numbers above the grid size are ignored");

// Notes: N toggles; placing a number clears it from notes in the row and column.
await page.keyboard.press("n");
await page.keyboard.press("1");
await page.keyboard.press("2");
assert.equal((await state()).notes[rowMate], (1 << 1) | (1 << 2));
await page.keyboard.press("n");
assert.equal((await state()).notesMode, false);

// The number pad works too and shows how many of each are left.
const b = free.find((i) => i !== a && i !== rowMate && Math.floor(i / 4) !== Math.floor(a / 4) && i % 4 !== a % 4);
await cell(b).click();
await page.getByRole("button", { name: new RegExp(`^Enter ${s.solution[b]},`) }).click();
assert.equal((await state()).entries[b], s.solution[b]);

// A full cage that misses its target: its label turns red.
s = await state();
const cageIndex = s.cages.findIndex(
  (c) => c.cells.length === 2 && c.cells.every((x) => !s.entries[x]),
);
if (cageIndex >= 0) {
  const cage = s.cages[cageIndex];
  const pair = [];
  for (let x = 1; x <= 4 && !pair.length; x++)
    for (let y = 1; y <= 4; y++) if (x !== y && !meets(cage.op, cage.target, [x, y])) pair.push(x, y);
  if (pair.length) {
    for (const [i, c] of cage.cells.entries()) {
      await cell(c).click();
      await page.keyboard.press(String(pair[i]));
    }
    const label = page.locator(".cages-cell").nth(cage.cells[0]).locator(".cage-label");
    assert.match(await label.getAttribute("class"), /wrong/);
    // Turning off "Show conflicts" hides it.
    await page.getByRole("switch", { name: "Show conflicts" }).click();
    assert.doesNotMatch(await label.getAttribute("class"), /wrong/);
    assert.equal(await page.locator(".cages-cell.conflict").count(), 0);
    await page.getByRole("switch", { name: "Show conflicts" }).click();
    for (const c of cage.cells) {
      await cell(c).click();
      await page.keyboard.press("Delete");
    }
  }
}

// Arrow keys move the selection.
await cell(5).click();
await page.keyboard.press("ArrowRight");
await page.keyboard.press("ArrowDown");
assert.equal((await state()).selected, 10);

// A hint fills a cell with the right number.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);
assert.equal(s.entries[s.selected], s.solution[s.selected]);

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).entries, s.entries);
await page.screenshot({ path: "output/checks/cages.png", fullPage: true });

// Finish it.
s = await state();
for (let i = 0; i < 16; i++) {
  if (s.entries[i] === s.solution[i]) continue;
  await cell(i).click();
  if (s.entries[i]) await page.keyboard.press("Delete");
  await page.keyboard.press(String(s.solution[i]));
}
s = await state();
assert.equal(s.status, "solved");
await page.getByText(/Solved in/).waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/cages-solved.png", fullPage: true });

// A hard 6×6 puzzle from the menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New puzzle/ }).first().click();
await ready(page, 6);
s = await state();
assert.equal(await page.locator(".cages-cell").count(), 36);
assert.equal(await page.locator(".number-pad-digits button").count(), 6);
assert.ok(s.cages.some((c) => c.op === "÷" || c.op === "-" || c.op === "×"));

// Home screen: card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Math Cages" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Math Cages" }).locator(".game-card-daily").count(), 1);

// Phone: tap a cell, tap a number; a 6×6 grid fits.
const phone = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
watch(phone);
await phone.goto(`${BASE}/#/cages`);
await ready(phone);
// No scrolling: the whole page fits the screen, settings live in a sheet.
assert.equal(await phone.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true);
assert.equal(await phone.getByRole("combobox", { name: "Difficulty" }).isVisible(), false);
// A fresh profile starts on Easy; choose Hard from the sheet, which closes on New puzzle.
await phone.getByRole("button", { name: "Settings" }).tap();
await phone.getByRole("combobox", { name: "Difficulty" }).tap();
await phone.getByRole("option", { name: /^Hard/ }).tap();
await phone.getByRole("button", { name: /New puzzle/ }).first().tap();
await ready(phone, 6);
assert.equal(await phone.locator(".settings-bar").count(), 0);
const ps = await state(phone);
const target = ps.entries.findIndex((v) => !v);
await cell(target, phone).tap();
await phone.getByRole("button", { name: new RegExp(`^Enter ${ps.solution[target]},`) }).tap();
assert.equal((await state(phone)).entries[target], ps.solution[target]);
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
const box = await cell(0, phone).boundingBox();
assert.ok(box.width >= 40, `6×6 cells are big enough to tap (${Math.round(box.width)} px)`);
await phone.screenshot({ path: "output/checks/cages-mobile.png", fullPage: true });
await phone.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: labels and givens, keyboard entry, row conflict, undo, notes, number pad, wrong cage label, conflicts toggle, arrows, hint, reload, full solve, hard 6×6, home card, phone tap; no browser errors.",
);
await browser.close();
