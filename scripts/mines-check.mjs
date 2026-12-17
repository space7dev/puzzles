// Browser check for Mine Finder. Needs `npm run dev` running.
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
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const cell = (i) => page.locator(".mines-cell").nth(i);
const loaded = () =>
  page.waitForFunction(() => {
    try {
      return JSON.parse(window.render_game_to_text()).game === "mines";
    } catch {
      return false;
    }
  });

await page.goto(`${BASE}/#/mines`);
await loaded();
let s = await state();
assert.equal(s.status, "ready");
assert.equal(s.mines, null);
assert.equal(await page.locator(".mines-cell").count(), 81);
assert.equal(await page.title(), "Mine Finder — Piece by Piece");

// The first tap is safe and opens an area.
await cell(40).click();
s = await state();
assert.equal(s.status, "playing");
assert.equal(s.mines[40], false);
assert.ok(s.revealed.filter(Boolean).length > 1);

// Right-click flags and unflags; the mine counter follows.
const hidden = s.revealed.findIndex((r) => !r);
await cell(hidden).click({ button: "right" });
assert.equal((await state()).flagged[hidden], true);
assert.match(await page.locator(".stat").nth(1).innerText(), /^9/);
await cell(hidden).click({ button: "right" });
assert.equal((await state()).flagged[hidden], false);

// Flag mode makes taps flag; Dig mode is back to opening cells.
await page.getByRole("button", { name: "Flag", exact: true }).click();
await cell(hidden).click();
assert.equal((await state()).flagged[hidden], true);
await page.getByRole("button", { name: "Dig", exact: true }).click();
await cell(hidden).click();
assert.equal((await state()).revealed[hidden], false, "flags protect cells");
// Keyboard: F toggles the flag on the selected cell.
await page.keyboard.press("f");
assert.equal((await state()).flagged[hidden], false);

// Progress survives a reload.
s = await state();
await page.waitForTimeout(300);
await page.reload();
await loaded();
assert.deepEqual((await state()).revealed, s.revealed);

// Hitting a mine loses; Undo mistake takes it back.
const mine = s.mines.findIndex((m, i) => m && !s.flagged[i]);
await cell(mine).click();
assert.equal((await state()).status, "lost");
await page.getByText("Oops, a mine").waitFor();
await page.screenshot({ path: "output/checks/mines-lost.png", fullPage: true });
await page.getByRole("button", { name: "Undo mistake" }).click();
s = await state();
assert.equal(s.status, "playing");
assert.equal(s.mistakes, 1);

// Clear the field by opening every safe cell.
for (let i = 0; i < 81; i++) {
  const now = await state();
  if (now.status !== "playing") break;
  if (!now.mines[i] && !now.revealed[i]) await cell(i).click();
}
s = await state();
assert.equal(s.status, "won");
assert.deepEqual(s.flagged, s.mines);
await page.getByText("Field cleared!").waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/mines-won.png", fullPage: true });

// A hard field from the menu, and the home screen badge.
await page.getByRole("combobox", { name: "Difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New field/ }).first().click();
s = await state();
assert.equal(s.size, 14);
assert.equal(s.status, "ready");
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card", { hasText: "Mine Finder" }).waitFor();
assert.equal(await page.locator(".game-card").count(), 13);

// Touch: a long press places a flag; a tap opens.
const touch = await browser.newContext({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 360, height: 800 },
});
const phone = await touch.newPage();
phone.on("pageerror", (error) => errors.push(error.message));
await phone.goto(`${BASE}/#/mines`);
await phone.waitForFunction(() => {
  try {
    return JSON.parse(window.render_game_to_text()).game === "mines";
  } catch {
    return false;
  }
});
const phoneState = () => phone.evaluate(() => JSON.parse(window.render_game_to_text()));
await phone.locator(".mines-cell").nth(40).tap();
const ps = await phoneState();
const target = ps.revealed.findIndex((r) => !r);
const box = await phone.locator(".mines-cell").nth(target).boundingBox();
const cdp = await touch.newCDPSession(phone);
const point = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }];
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point });
await phone.waitForTimeout(650);
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(100);
const after = await phoneState();
assert.equal(after.flagged[target], true, "long press flags");
assert.equal(after.revealed[target], false, "long press doesn't also open");
await phone.screenshot({ path: "output/checks/mines-mobile.png", fullPage: true });
assert.equal(
  await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: safe first tap, flags (right-click, flag mode, F key), reload, lose + undo mistake, full clear, hard field, home badge, touch long-press, mobile layout; no browser errors.",
);
await browser.close();
