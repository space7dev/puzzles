// Browser check for Lamplight. Needs `npm run dev` running.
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
        return s.game === "light" && !s.preparing && s.board && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 60000 },
  );
const square = (i, p = page) => p.locator(".light-board > *").nth(i);
const WHITE = -1;

await page.goto(`${BASE}/#/light`);
await ready();
let s = await state();
assert.equal(s.size, 7);
assert.equal(s.difficulty, "easy");
assert.equal(await page.locator(".light-board > *").count(), 49);
assert.equal(await page.locator(".light-cell").count(), s.board.filter((x) => x === WHITE).length);
assert.equal(await page.title(), "Lamplight — Piece by Piece");
assert.equal(await page.locator('.light-cell[tabindex="0"]').count(), 1, "one tab stop for the grid");

// A tap places a lamp and lights its lines; again for a dot; again to clear.
const lamp = s.solution[0];
await square(lamp).click();
s = await state();
assert.equal(s.marks[lamp], 1);
assert.ok((await page.locator(".light-cell.lit").count()) >= 1);
await square(lamp).click();
assert.equal((await state()).marks[lamp], 2);
await square(lamp).click();
assert.equal((await state()).marks[lamp], 0);
// Right-click marks a dot; Undo takes it back.
await square(lamp).click({ button: "right" });
assert.equal((await state()).marks[lamp], 2);
await page.getByRole("button", { name: "Undo" }).click();
assert.equal((await state()).marks[lamp], 0);

// Two lamps in one line clash.
const n = s.size;
const sees = (a, b) => {
  const [ra, ca, rb, cb] = [Math.floor(a / n), a % n, Math.floor(b / n), b % n];
  if (ra !== rb && ca !== cb) return false;
  const step = ra === rb ? 1 : n;
  for (let c = Math.min(a, b) + step; c < Math.max(a, b); c += step) if (s.board[c] !== WHITE) return false;
  return true;
};
const whites = s.board.flatMap((x, i) => (x === WHITE ? [i] : []));
const [p, q] = whites.flatMap((a) => whites.filter((b) => b > a && sees(a, b)).map((b) => [a, b]))[0];
await square(p).click();
await square(q).click();
assert.equal(await page.locator(".light-cell.clash").count(), 2);
await page.getByText("Two lamps are shining on each other").waitFor();
await page.getByRole("button", { name: "Clear" }).click();
assert.ok((await state()).marks.every((m) => m === 0));

// Keyboard: arrows move (skipping walls), L, X, Delete, Ctrl+Z.
await square(lamp).focus();
assert.equal((await state()).selected, lamp);
await page.keyboard.press("l");
assert.equal((await state()).marks[lamp], 1);
await page.keyboard.press("x");
assert.equal((await state()).marks[lamp], 2);
await page.keyboard.press("Delete");
assert.equal((await state()).marks[lamp], 0);
await page.keyboard.press("Control+z");
assert.equal((await state()).marks[lamp], 2);
const before = (await state()).selected;
for (const key of ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"]) {
  await page.keyboard.press(key);
  const now = (await state()).selected;
  assert.equal(s.board[now], WHITE, "the cursor stays on white squares");
}
assert.ok(before !== null);

// A hint fixes a square.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).marks, s.marks);
await page.screenshot({ path: "output/checks/light.png" });

// Place the rest of the answer, clearing anything else.
await page.getByRole("button", { name: "Clear" }).click();
for (const cell of s.solution) await square(cell).click();
s = await state();
assert.equal(s.status, "solved");
await page.getByText("All lit!").waitFor();
assert.equal(await page.locator(".light-cell.lit").count(), s.board.filter((x) => x === WHITE).length);
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/light-solved.png" });

// A hard 13×13 board from the menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New board/ }).first().click();
await ready(page, 13);
assert.equal(await page.locator(".light-board > *").count(), 169);
await page.screenshot({ path: "output/checks/light-hard.png" });

// Home screen card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Lamplight" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Lamplight" }).locator(".game-card-daily").count(), 1);

// Phone, dark mode: taps place lamps; the page fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 }, colorScheme: "dark" });
const phone = await touch.newPage();
watch(phone);
await phone.addInitScript(() => localStorage.setItem("piece-by-piece-theme", "dark"));
await phone.goto(`${BASE}/#/light`);
await ready(phone);
const ps = await state(phone);
await square(ps.solution[0], phone).tap();
assert.equal((await state(phone)).marks[ps.solution[0]], 1);
assert.equal(await phone.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true);
await phone.screenshot({ path: "output/checks/light-mobile.png" });
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: tap cycle, right-click dot, undo, clash, clear, keyboard (arrows skip walls, L, X, Delete, Ctrl+Z), hint, reload, full solve, hard 13×13, home card, phone dark; no browser errors.",
);
await browser.close();
