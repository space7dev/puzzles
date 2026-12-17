// Browser check for Number Bridges. Needs `npm run dev` running.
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
        return s.game === "bridges" && s.islands && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 30000 },
  );
const island = (i, p = page) => p.locator(".bridges-hit").nth(i);
const centre = async (i, p = page) => {
  const box = await island(i, p).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2, box.width];
};
/** Drags from an island one square towards its partner on a link. */
const build = async (link, p = page) => {
  const [x, y, w] = await centre(link.a, p);
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + (link.horizontal ? w : 0), y + (link.horizontal ? 0 : w), { steps: 4 });
  await p.mouse.up();
};

await page.goto(`${BASE}/#/bridges`);
await ready();
let s = await state();
assert.equal(s.size, 7);
assert.equal(s.difficulty, "easy");
assert.ok(s.islands.length >= 8 && s.islands.length <= 12);
assert.equal(await page.locator(".bridges-hit").count(), s.islands.length);
assert.equal(await page.locator(".bridges-island").count(), s.islands.length);
assert.equal(await page.title(), "Number Bridges — Piece by Piece");
assert.equal(await page.locator('.bridges-hit[tabindex="0"]').count(), 1, "one tab stop for the islands");

// Drag out a bridge, then again for a double; the island counts update.
const double = s.links.findIndex((_, i) => s.solution[i] === 2);
const target = double >= 0 ? double : s.solution.findIndex((v) => v > 0);
const link = s.links[target];
await build(link);
assert.equal((await state()).bridges[target], 1);
await build(link);
s = await state();
assert.equal(s.bridges[target], 2);
assert.equal(s.moves, 2);
assert.equal(await page.locator(".bridges-bridge line").count(), 2);

// A tap on the water between them takes the bridges away; Undo brings them back.
const [ax, ay, w] = await centre(link.a);
const steps = link.cells.length ? 1 : 0.5;
await page.mouse.click(ax + (link.horizontal ? w * steps : 0), ay + (link.horizontal ? 0 : w * steps));
if (link.cells.length) assert.equal((await state()).bridges[target], 0);
await page.getByRole("button", { name: "Undo" }).click();
assert.equal((await state()).bridges[target], 2);

// Keyboard: arrows move between islands, Shift+arrow builds, Delete clears, Ctrl+Z undoes.
await island(link.a).click();
assert.equal((await state()).selected, link.a);
const way = link.horizontal ? "ArrowRight" : "ArrowDown";
const other = s.links.findIndex((l, i) => i !== target && s.solution[i] > 0);
await island(s.links[other].a).click();
await page.keyboard.press(`Shift+${s.links[other].horizontal ? "ArrowRight" : "ArrowDown"}`);
assert.equal((await state()).bridges[other], 1);
await page.keyboard.press("Delete");
assert.equal((await state()).bridges[other], 0);
await page.keyboard.press("Control+z");
assert.equal((await state()).bridges[other], 1);
await island(link.a).click();
await page.keyboard.press(way);
assert.notEqual((await state()).selected, link.a, "an arrow moves to another island");

// A hint fixes a bridge.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).bridges, s.bridges);
await page.screenshot({ path: "output/checks/bridges.png" });

// Clear, then build the whole answer from the keyboard.
await page.getByRole("button", { name: "Clear" }).click();
assert.ok((await state()).bridges.every((v) => v === 0));
for (let i = 0; i < s.links.length; i++) {
  if (!s.solution[i]) continue;
  await island(s.links[i].a).click();
  for (let k = 0; k < s.solution[i]; k++) await page.keyboard.press(`Shift+${s.links[i].horizontal ? "ArrowRight" : "ArrowDown"}`);
}
s = await state();
assert.equal(s.status, "solved");
await page.getByText("All connected!").waitFor();
assert.equal(await page.locator(".bridges-island.done").count(), s.islands.length);
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/bridges-solved.png" });

// A hard 12×12 board from the menu.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New board/ }).first().click();
await ready(page, 12);
s = await state();
assert.ok(s.islands.length >= 24 && s.islands.length <= 34);
await page.screenshot({ path: "output/checks/bridges-hard.png" });

// Home screen card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Number Bridges" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Number Bridges" }).locator(".game-card-daily").count(), 1);

// Phone: a touch drag builds a bridge; the page fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
const phone = await touch.newPage();
watch(phone);
await phone.goto(`${BASE}/#/bridges`);
await ready(phone);
const ps = await state(phone);
const pick = ps.solution.findIndex((v) => v > 0);
const [px, py, pw] = await centre(ps.links[pick].a, phone);
const cdp = await touch.newCDPSession(phone);
const [tx, ty] = ps.links[pick].horizontal ? [px + pw, py] : [px, py + pw];
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: px, y: py }] });
for (let k = 1; k <= 4; k++)
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: px + ((tx - px) * k) / 4, y: py + ((ty - py) * k) / 4 }],
  });
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(100);
assert.equal((await state(phone)).bridges[pick], 1, "touch drag builds a bridge");
assert.equal(await phone.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true);
await phone.screenshot({ path: "output/checks/bridges-mobile.png" });
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: drag to build and double, tap to remove, undo, keyboard (move, Shift+arrow, Delete, Ctrl+Z), hint, reload, full solve, hard 12×12, home card, phone touch drag; no browser errors.",
);
await browser.close();
