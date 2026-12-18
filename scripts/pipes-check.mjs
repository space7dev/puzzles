// Browser check for Pipe Connect. Needs `npm run dev` running.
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
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const state = (p = page) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
const loaded = (p = page) =>
  p.waitForFunction(() => {
    try {
      return JSON.parse(window.render_game_to_text()).game === "pipes";
    } catch {
      return false;
    }
  });
const cell = (i) => page.locator(".pipes-cell").nth(i);
const rotateMask = (m, t) => ((m << t) | (m >> (4 - t))) & 15;
const aligned = (s, i) => rotateMask(s.pipes[i], s.rotations[i]) === s.pipes[i];
const turns = (m) => [1, 2, 3].find((t) => rotateMask(m, t) === m) ?? 4;

await page.goto(`${BASE}/#/pipes`);
await loaded();
let s = await state();
assert.equal(s.size, 5);
assert.equal(s.status, "playing");
assert.equal(await page.locator(".pipes-cell").count(), 25);
assert.equal(await page.title(), "Pipe Connect — Piece by Piece");
assert.equal(await page.locator(".pipes-cell.source").count(), 1);

// Tap turns clockwise; Undo turns it back.
const corner = s.pipes.findIndex((m) => turns(m) === 4);
await cell(corner).click();
assert.equal((await state()).rotations[corner], (s.rotations[corner] + 1) % 4);
await page.getByRole("button", { name: "Undo" }).click();
assert.equal((await state()).rotations[corner], s.rotations[corner]);

// Right-click locks: a locked tile ignores taps.
await cell(corner).click({ button: "right" });
assert.equal((await state()).locked[corner], true);
await cell(corner).click();
assert.equal((await state()).rotations[corner], s.rotations[corner]);
await cell(corner).click({ button: "right" });
assert.equal((await state()).locked[corner], false);

// Keyboard: R turns, Shift+R turns back, L locks, Ctrl+Z undoes, arrows move.
await page.keyboard.press("r");
assert.equal((await state()).rotations[corner], (s.rotations[corner] + 1) % 4);
await page.keyboard.press("Shift+R");
assert.equal((await state()).rotations[corner], s.rotations[corner]);
await page.keyboard.press("r");
await page.keyboard.press("Control+z");
assert.equal((await state()).rotations[corner], s.rotations[corner]);
await page.keyboard.press("l");
assert.equal((await state()).locked[corner], true);
await page.keyboard.press("l");
const before = (await state()).selected;
await page.keyboard.press(before % 5 < 4 ? "ArrowRight" : "ArrowLeft");
assert.equal(Math.abs((await state()).selected - before), 1);

// Progress survives a reload.
await cell(corner).click();
s = await state();
await page.waitForTimeout(300);
await page.reload();
await loaded();
assert.deepEqual((await state()).rotations, s.rotations);
await page.screenshot({ path: "output/checks/pipes.png", fullPage: true });

// Solve by turning every tile into its solution orientation.
for (let i = 0; i < 25; i++) {
  for (let k = 0; k < 4; k++) {
    const now = await state();
    if (now.status !== "playing" || aligned(now, i)) break;
    await cell(i).click();
  }
}
s = await state();
assert.equal(s.status, "solved");
assert.equal(s.reached, 25);
await page.getByText("All connected!").waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/pipes-solved.png", fullPage: true });

// A medium network; a hint aligns and locks a tile.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Medium/ }).click();
await page.getByRole("button", { name: /New network/ }).first().click();
s = await state();
assert.equal(s.size, 7);
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);
assert.ok(aligned(s, s.selected) && s.locked[s.selected]);

// Home screen badge.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Pipe Connect" }).innerText(), /In progress/);

// Touch: a long press locks; mobile layout fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 800 } });
const phone = await touch.newPage();
phone.on("pageerror", (error) => errors.push(error.message));
await phone.goto(`${BASE}/#/pipes`);
await loaded(phone);
const box = await phone.locator(".pipes-cell").nth(3).boundingBox();
const cdp = await touch.newCDPSession(phone);
const point = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }];
const ps = await state(phone);
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point });
await phone.waitForTimeout(650);
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(100);
const after = await state(phone);
assert.equal(after.locked[3], true, "long press locks");
assert.equal(after.rotations[3], ps.rotations[3], "long press doesn't also turn");
await phone.locator(".pipes-cell").nth(4).tap();
assert.equal((await state(phone)).rotations[4], (ps.rotations[4] + 1) % 4, "tap turns");
await phone.screenshot({ path: "output/checks/pipes-mobile.png", fullPage: true });
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: turn, undo, lock (right-click, L key, long press), keyboard, reload, full solve, medium hint, home badge, touch, mobile layout; no browser errors.",
);
await browser.close();
