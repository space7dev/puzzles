// Browser check for Word Search. Needs `npm run dev` running.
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
      return JSON.parse(window.render_game_to_text()).game === "words";
    } catch {
      return false;
    }
  });
const cellIn = (p, i) => p.locator(".words-cell").nth(i);
const center = async (p, i) => {
  const box = await cellIn(p, i).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
async function drag(from, to) {
  await page.mouse.move(...(await center(page, from)));
  await page.mouse.down();
  await page.mouse.move(...(await center(page, to)), { steps: 8 });
  await page.mouse.up();
}

await page.goto(`${BASE}/#/words`);
await loaded();
let s = await state();
assert.equal(s.size, 8);
assert.equal(s.words.length, 6);
assert.equal(await page.locator(".words-cell").count(), 64);
assert.equal(await page.locator(".word-list li").count(), 6);
assert.equal(await page.title(), "Word Search — Piece by Piece");

// Drag from the first letter to the last.
const [w0, w1, w2] = s.words;
await drag(w0.cells[0], w0.cells.at(-1));
s = await state();
assert.deepEqual(s.found, [0]);
assert.match(await page.locator(".word-list li").first().getAttribute("class"), /found/);
assert.equal(await page.locator(".band.c0").count(), 1);

// Tap the last letter, then the first (backwards works too).
await cellIn(page, w1.cells.at(-1)).click();
assert.equal((await state()).anchor, w1.cells.at(-1));
await cellIn(page, w1.cells[0]).click();
s = await state();
assert.deepEqual(s.found, [0, 1]);
assert.equal(s.anchor, null);

// A line that isn't a word changes nothing.
const used = new Set(s.words.flatMap((w) => w.cells));
const blank = [...Array(64).keys()].find((i) => i % 8 < 6 && !used.has(i) && !used.has(i + 1) && !used.has(i + 2));
if (blank !== undefined) {
  await drag(blank, blank + 2);
  assert.equal((await state()).found.length, 2);
}

// Keyboard: arrows move, Enter marks both ends, Escape cancels.
await cellIn(page, 0).click();
await page.keyboard.press("Escape");
assert.equal((await state()).anchor, null);
async function moveCursorTo(target) {
  for (;;) {
    const { cursor } = await state();
    if (cursor === target) return;
    const [r, c, tr, tc] = [Math.floor(cursor / 8), cursor % 8, Math.floor(target / 8), target % 8];
    await page.keyboard.press(r < tr ? "ArrowDown" : r > tr ? "ArrowUp" : c < tc ? "ArrowRight" : "ArrowLeft");
  }
}
await moveCursorTo(w2.cells[0]);
await page.keyboard.press("Enter");
await moveCursorTo(w2.cells.at(-1));
await page.keyboard.press("Enter");
assert.deepEqual((await state()).found, [0, 1, 2]);

// A hint highlights a word's first letter.
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);
assert.equal(await page.locator(".words-cell.hinted").count(), 1);

// Progress survives a reload.
await page.waitForTimeout(300);
await page.reload();
await loaded();
assert.deepEqual((await state()).found, s.found);
await page.screenshot({ path: "output/checks/words.png", fullPage: true });

// Find the rest.
for (const [index, word] of s.words.entries())
  if (!s.found.includes(index)) await drag(word.cells[0], word.cells.at(-1));
s = await state();
assert.equal(s.status, "solved");
await page.getByText("All found!").waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/words-solved.png", fullPage: true });

// Hard puzzle with a chosen theme.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("combobox", { name: "Theme" }).click();
await page.getByRole("option", { name: /^Night sky/ }).click();
await page.getByRole("button", { name: /New puzzle/ }).first().click();
s = await state();
assert.equal(s.size, 14);
assert.equal(s.words.length, 12);
assert.equal(s.themeId, "sky");
await page.getByRole("heading", { name: "Night sky" }).waitFor();

// Touch: drag a word on a phone; layout fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 800 } });
const phone = await touch.newPage();
phone.on("pageerror", (error) => errors.push(error.message));
await phone.goto(`${BASE}/#/words`);
await loaded(phone);
const ps = await state(phone);
const word = ps.words[0];
const cdp = await touch.newCDPSession(phone);
await cellIn(phone, word.cells[0]).scrollIntoViewIfNeeded();
const [x1, y1] = await center(phone, word.cells[0]);
const [x2, y2] = await center(phone, word.cells.at(-1));
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
for (let i = 1; i <= 6; i++)
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x1 + ((x2 - x1) * i) / 6, y: y1 + ((y2 - y1) * i) / 6 }],
  });
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(100);
assert.ok((await state(phone)).found.includes(0), "touch drag finds a word");
await phone.screenshot({ path: "output/checks/words-mobile.png", fullPage: true });
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: drag, tap-tap (backwards), misses ignored, keyboard selection, hint, reload, full solve, hard themed puzzle, touch drag, mobile layout; no browser errors.",
);
await browser.close();
