// Browser check for Garden Plots. Needs `npm run dev` running.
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
        return s.game === "garden" && !s.preparing && s.beds && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 60000 },
  );
const cell = (i, p = page) => p.locator(".garden-cell").nth(i);
const center = async (i, p = page) => {
  const box = await cell(i, p).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const around = (c, n) => {
  const out = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const r = Math.floor(c / n) + dr;
      const k = (c % n) + dc;
      if ((dr || dc) && r >= 0 && r < n && k >= 0 && k < n) out.push(r * n + k);
    }
  return out;
};

await page.goto(`${BASE}/#/garden`);
await ready();
let s = await state();
assert.equal(s.size, 6);
assert.equal(s.difficulty, "easy");
assert.equal(await page.locator(".garden-cell").count(), 36);
assert.equal(await page.title(), "Garden Plots — Piece by Piece");
assert.equal(new Set(s.beds).size, 6, "six beds");
assert.equal(await page.locator('.garden-cell[tabindex="0"]').count(), 1, "one tab stop for the grid");
const n = s.size;
const [first] = s.solution;

// Tap cycles: cross, flower, empty.
await cell(first).click();
assert.equal((await state()).marks[first], 1);
await cell(first).click();
assert.equal((await state()).marks[first], 2);
assert.equal(await cell(first).locator(".garden-flower").count(), 1);
await cell(first).click();
assert.equal((await state()).marks[first], 0);

// A drag crosses every empty cell it passes, as one undo step.
const rowCells = [0, 1, 2, 3].map((c) => (n - 1) * n + c);
await page.mouse.move(...(await center(rowCells[0])));
await page.mouse.down();
await page.mouse.move(...(await center(rowCells[3])), { steps: 10 });
await page.mouse.up();
s = await state();
assert.ok(rowCells.every((c) => s.marks[c] === 1), "dragged cells are crossed");
await page.getByRole("button", { name: "Undo" }).click();
s = await state();
assert.ok(rowCells.every((c) => s.marks[c] === 0), "one undo takes back the whole drag");

// Touching flowers break a rule and turn red.
await cell(first).click();
await cell(first).click();
const touching = around(first, n)[0];
await cell(touching).click();
await cell(touching).click();
assert.equal(await page.locator(".garden-cell.conflict").count(), 2);
await page.keyboard.press("Control+z");
await page.keyboard.press("Control+z");
assert.equal(await page.locator(".garden-cell.conflict").count(), 0);

// "Show blocked cells" dots the cells a flower rules out.
assert.equal(await page.locator(".garden-cell.blocked").count(), 0);
await page.getByRole("switch", { name: "Show blocked cells" }).click();
assert.ok((await page.locator(".garden-cell.blocked").count()) >= n - 1);
await page.getByRole("switch", { name: "Show blocked cells" }).click();
assert.equal(await page.locator(".garden-cell.blocked").count(), 0);

// Keyboard: arrows move, X crosses, F plants, Delete clears.
await cell(0).click();
await page.keyboard.press("Control+z"); // undo that tap's cross
await page.keyboard.press("ArrowRight");
await page.keyboard.press("ArrowDown");
assert.equal((await state()).selected, n + 1);
await page.keyboard.press("x");
assert.equal((await state()).marks[n + 1], 1);
await page.keyboard.press("f");
assert.equal((await state()).marks[n + 1], 2);
await page.keyboard.press("Delete");
assert.equal((await state()).marks[n + 1], 0);

// A hint plants (or fixes) a flower.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);
assert.ok(s.solution.some((c) => s.marks[c] === 2));

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).marks, s.marks);
await page.screenshot({ path: "output/checks/garden.png", fullPage: true });

// Plant the rest.
s = await state();
for (const c of s.solution) {
  const mark = (await state()).marks[c];
  if (mark === 2) continue;
  if (mark === 0) await cell(c).click();
  await cell(c).click();
}
s = await state();
assert.equal(s.status, "solved");
await page.getByText("In full bloom!").waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/garden-solved.png", fullPage: true });

// A hard 8×8 garden from the menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New garden/ }).first().click();
await ready(page, 8);
assert.equal(await page.locator(".garden-cell").count(), 64);

// Home screen card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Garden Plots" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Garden Plots" }).locator(".game-card-daily").count(), 1);

// Phone: tap twice to plant; a touch drag crosses cells; layout fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 800 } });
const phone = await touch.newPage();
watch(phone);
await phone.goto(`${BASE}/#/garden`);
await ready(phone);
const ps = await state(phone);
await cell(ps.solution[0], phone).tap();
await cell(ps.solution[0], phone).tap();
assert.equal((await state(phone)).marks[ps.solution[0]], 2, "two taps plant");
const strip = [0, 1, 2].map((c) => (ps.size - 1) * ps.size + c);
const cdp = await touch.newCDPSession(phone);
await cell(strip[0], phone).scrollIntoViewIfNeeded();
const [x1, y1] = await center(strip[0], phone);
const [x2, y2] = await center(strip[2], phone);
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
for (let i = 1; i <= 6; i++)
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x1 + ((x2 - x1) * i) / 6, y: y1 + ((y2 - y1) * i) / 6 }],
  });
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(100);
const after = await state(phone);
assert.ok(strip.every((c) => after.marks[c] === 1 || after.marks[c] === 2), "touch drag crosses cells");
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await phone.screenshot({ path: "output/checks/garden-mobile.png", fullPage: true });
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: tap cycle, drag to cross (one undo), touching conflict, blocked helper, keyboard, hint, reload, full solve, hard 8×8, home card, phone taps and touch drag; no browser errors.",
);
await browser.close();
