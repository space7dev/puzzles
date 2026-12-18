// Browser check for Link the Dots. Needs `npm run dev` running.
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
        return s.game === "dots" && !s.preparing && s.pairs && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 60000 },
  );
const cell = (i, p = page) => p.locator(".dots-cell").nth(i);
const center = async (i, p = page) => {
  const box = await cell(i, p).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
/** Drags the mouse through the middle of each square in turn. */
const drag = async (cells, p = page) => {
  const [x, y] = await center(cells[0], p);
  await p.mouse.move(x, y);
  await p.mouse.down();
  for (const c of cells.slice(1)) {
    const [cx, cy] = await center(c, p);
    await p.mouse.move(cx, cy, { steps: 3 });
  }
  await p.mouse.up();
};
const sameLine = (a, b) => JSON.stringify(a) === JSON.stringify(b) || JSON.stringify(a) === JSON.stringify([...b].reverse());

await page.goto(`${BASE}/#/dots`);
await ready();
let s = await state();
assert.equal(s.size, 5);
assert.equal(s.difficulty, "easy");
assert.ok(s.pairs.length >= 4 && s.pairs.length <= 5);
assert.equal(await page.locator(".dots-cell").count(), 25);
assert.equal(await page.locator(".dots-dot").count(), s.pairs.length * 2);
assert.equal(await page.title(), "Link the Dots — Piece by Piece");
assert.equal(await page.locator('.dots-cell[tabindex="0"]').count(), 1, "one tab stop for the grid");
const n = s.size;

// Drag a whole line with the mouse.
await drag(s.solution[0]);
s = await state();
assert.deepEqual(s.paths[0], s.solution[0]);
assert.equal(s.moves, 1);
assert.equal(await page.locator(".dots-line.linked").count(), 1);
assert.ok((await page.locator(".dots-cell.linked").count()) >= s.solution[0].length);
assert.match(await page.locator(".stat", { hasText: "LINKED" }).innerText(), new RegExp(`1\\s*/${s.pairs.length}`));

// A tap on its dot clears it; Undo brings it back.
await cell(s.pairs[0][1]).click();
assert.deepEqual((await state()).paths[0], []);
await page.getByRole("button", { name: "Undo" }).click();
assert.deepEqual((await state()).paths[0], s.solution[0]);

// Drawing back along a line rubs it out, in the same stroke.
const second = s.solution[1];
await drag([...second.slice(0, 3), second[1]]);
assert.deepEqual((await state()).paths[1], second.slice(0, 2));

// Keyboard: pick up pair 2's dot, draw its line with the arrows.
const empty = [...Array(n * n).keys()].find((c) => !s.pairs.flat().includes(c) && !s.solution[0].includes(c) && !second.includes(c));
await cell(empty).click();
assert.equal((await state()).selected, empty);
const go = async (from, to) => {
  const [dr, dc] = [Math.floor(to / n) - Math.floor(from / n), (to % n) - (from % n)];
  for (let i = 0; i < Math.abs(dr); i++) await page.keyboard.press(dr > 0 ? "ArrowDown" : "ArrowUp");
  for (let i = 0; i < Math.abs(dc); i++) await page.keyboard.press(dc > 0 ? "ArrowRight" : "ArrowLeft");
};
await go(empty, second[0]);
assert.equal((await state()).selected, second[0]);
await page.keyboard.press("Enter");
assert.equal((await state()).drawing, 1);
for (let i = 1; i < second.length; i++) await go(second[i - 1], second[i]);
s = await state();
assert.equal(s.drawing, null, "reaching the partner puts the line down");
assert.deepEqual(s.paths[1], second);
await page.keyboard.press("Delete");
assert.deepEqual((await state()).paths[1], []);
await page.keyboard.press("Control+z");
assert.deepEqual((await state()).paths[1], second);

// A hint draws a line of the answer.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);
assert.ok(s.paths.filter((path, i) => sameLine(path, s.solution[i])).length >= 3);

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).paths, s.paths);
await page.screenshot({ path: "output/checks/dots.png", fullPage: true });

// Draw the rest.
for (let i = 0; i < s.pairs.length; i++) if (!sameLine((await state()).paths[i], s.solution[i])) await drag(s.solution[i]);
s = await state();
assert.equal(s.status, "solved");
await page.getByText("All linked!").waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/dots-solved.png", fullPage: true });

// A hard 9×9 board from the menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New board/ }).first().click();
await ready(page, 9);
assert.equal(await page.locator(".dots-cell").count(), 81);
s = await state();
assert.ok(s.pairs.length >= 9 && s.pairs.length <= 11);
await page.screenshot({ path: "output/checks/dots-hard.png", fullPage: true });

// Home screen card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Link the Dots" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Link the Dots" }).locator(".game-card-daily").count(), 1);

// Phone: a touch drag draws a line; the layout fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 800 } });
const phone = await touch.newPage();
watch(phone);
await phone.goto(`${BASE}/#/dots`);
await ready(phone);
const ps = await state(phone);
const line = ps.solution.find((path, i) => !sameLine(ps.paths[i], path));
const pair = ps.solution.indexOf(line);
const cdp = await touch.newCDPSession(phone);
await cell(line[0], phone).scrollIntoViewIfNeeded();
const points = [];
for (const c of line) points.push(await center(c, phone));
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: points[0][0], y: points[0][1] }] });
for (let i = 1; i < points.length; i++)
  for (let k = 1; k <= 3; k++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: points[i - 1][0] + ((points[i][0] - points[i - 1][0]) * k) / 3,
          y: points[i - 1][1] + ((points[i][1] - points[i - 1][1]) * k) / 3,
        },
      ],
    });
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(100);
assert.ok(sameLine((await state(phone)).paths[pair], line), "touch drag draws a line");
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await phone.screenshot({ path: "output/checks/dots-mobile.png", fullPage: true });
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: mouse drag, tap to clear + undo, rub out in one stroke, keyboard drawing, Delete + Ctrl+Z, hint, reload, full solve, hard 9×9, home card, phone touch drag; no browser errors.",
);
await browser.close();
