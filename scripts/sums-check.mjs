// Browser check for Cross Sums. Needs `npm run dev` running.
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
        return s.game === "sums" && !s.preparing && s.white && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 60000 },
  );
const square = (i, p = page) => p.locator(".sums-board > *").nth(i);

await page.goto(`${BASE}/#/sums`);
await ready();
let s = await state();
assert.equal(s.size, 6);
assert.equal(s.difficulty, "easy");
const whites = s.white.flatMap((open, i) => (open ? [i] : []));
assert.equal(await page.locator(".sums-cell").count(), whites.length);
assert.ok((await page.locator(".sums-clue").count()) > 0);
assert.equal(await page.title(), "Cross Sums — Piece by Piece");
assert.equal(await page.locator('.sums-cell[tabindex="0"]').count(), 1, "one tab stop for the grid");

// Pick a square and enter digits by pad and keyboard; the same digit clears it.
const [a, b] = whites;
await square(a).click();
await page.getByRole("button", { name: `Enter ${s.solution[a]}`, exact: true }).click();
assert.equal((await state()).entries[a], s.solution[a]);
await page.keyboard.press(String(s.solution[a]));
assert.equal((await state()).entries[a], 0);
await page.keyboard.press(String(s.solution[a]));
// The combinations helper names both runs of the selected square.
assert.match(await page.locator(".sums-combos").innerText(), /Across \d+ in \d+:.*Down \d+ in \d+:/s);

// A repeated digit in a run is marked; Erase and Undo.
const next = b === a + 1 ? b : whites.find((c) => c === a + 1);
if (next !== undefined) {
  await square(next).click();
  await page.keyboard.press(String(s.solution[a]));
  assert.equal(await page.locator(".sums-cell.conflict").count(), 2);
  await page.getByRole("button", { name: "Erase" }).click();
  assert.equal((await state()).entries[next], 0);
  await page.getByRole("button", { name: "Undo" }).click();
  assert.equal((await state()).entries[next], s.solution[a]);
  await page.keyboard.press("Delete");
}

// Notes: N switches modes; notes go in as pencil marks.
await square(b).click();
await page.keyboard.press("n");
assert.equal((await state()).notesMode, true);
await page.keyboard.press("1");
await page.keyboard.press("2");
assert.equal((await state()).notes[b], (1 << 1) | (1 << 2));
await page.keyboard.press("n");
// Arrows move between white squares.
await page.keyboard.press("ArrowRight");
assert.ok(s.white[(await state()).selected]);

// A hint fills a square.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).entries, s.entries);
await page.screenshot({ path: "output/checks/sums.png" });

// Fill in the rest of the answer from the keyboard.
for (const cell of whites) {
  if ((await state()).entries[cell] === s.solution[cell]) continue;
  await square(cell).click();
  await page.keyboard.press(String(s.solution[cell]));
}
s = await state();
assert.equal(s.status, "solved");
await page.getByText("All adds up!").waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
assert.equal(await page.locator(".sums-across.over, .sums-down.over").count(), 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/sums-solved.png" });

// A hard board from the menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New puzzle/ }).first().click();
await ready(page, 9);
await page.screenshot({ path: "output/checks/sums-hard.png" });

// Home screen card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Cross Sums" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Cross Sums" }).locator(".game-card-daily").count(), 1);

// Phone: tap a square and a number; the page fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
const phone = await touch.newPage();
watch(phone);
await phone.goto(`${BASE}/#/sums`);
await ready(phone);
const ps = await state(phone);
const first = ps.white.indexOf(true);
await square(first, phone).tap();
await phone.getByRole("button", { name: `Enter ${ps.solution[first]}`, exact: true }).tap();
assert.equal((await state(phone)).entries[first], ps.solution[first]);
assert.equal(await phone.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true);
await phone.screenshot({ path: "output/checks/sums-mobile.png" });
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: pad and keyboard entry, clear by repeat, combinations helper, repeat marked, erase, undo, notes, arrows, hint, reload, full solve, hard board, home card, phone tap; no browser errors.",
);
await browser.close();
