import { solvePuzzle } from "./solve-puzzle.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const BASE = process.env.APP_URL ?? "http://localhost:5173";
import fs from "node:fs";

fs.mkdirSync("output/checks", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
// This check measures the fireworks exactly, so always play that effect (development builds only).
await page.addInitScript(() => localStorage.setItem("celebration:force", "fireworks"));
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
const state = () =>
  page.evaluate(() => JSON.parse(window.render_game_to_text()));
await page.goto(`${BASE}/#/slide`);
await page.waitForFunction(
  () => typeof window.render_game_to_text === "function",
);
await page
  .locator(".image-option img")
  .first()
  .evaluate((image) => image.decode());
await page.screenshot({ path: "output/checks/desktop.png", fullPage: true });
await page.getByRole("button", { name: "Shuffle & play" }).click();
let before = await state();
assert.equal(before.status, "playing");
const first = page.locator(".tile.movable").first();
await first.click();
assert.equal((await state()).moves, 1);
await page.getByTitle("Undo last move").click();
assert.deepEqual((await state()).tiles, before.tiles);
assert.equal((await state()).moves, 2);
await page.getByRole("switch").click();
assert.equal(await page.locator(".tile-number").count(), 8);
await page.getByRole("button", { name: "Peek at picture" }).click();
assert.equal(await page.locator(".whole-picture.visible").count(), 1);
await page.keyboard.press("ArrowLeft");
assert.equal((await state()).moves, 2);
await page.getByRole("button", { name: "Back to puzzle" }).click();
const gap = before.tiles.indexOf(0);
await page.keyboard.press(gap >= 3 ? "ArrowDown" : "ArrowUp");
assert.equal((await state()).moves, 3);
await page.screenshot({ path: "output/checks/playing.png", fullPage: true });

await solvePuzzle(page);
assert.equal((await state()).status, "solved");
assert.equal(await page.locator(".firework-spark").count(), 196);
assert.equal(await page.locator(".solved-reveal").count(), 1);
assert.equal(
  await page
    .locator(".celebration-effect")
    .evaluate((el) => getComputedStyle(el).pointerEvents),
  "none",
);
await page.waitForTimeout(900);
await page.screenshot({ path: "output/checks/solved.png", fullPage: true });
await page.emulateMedia({ reducedMotion: "reduce" });
assert.equal(
  await page
    .locator(".celebration-effect")
    .evaluate((el) => getComputedStyle(el).display),
  "none",
);
assert.equal(
  await page
    .locator(".solved-reveal")
    .evaluate((el) => getComputedStyle(el).animationName),
  "none",
);
await page.emulateMedia({ reducedMotion: "no-preference" });
const elapsed = (await state()).elapsed;
await page.waitForTimeout(1100);
assert.equal((await state()).elapsed, elapsed);
await page.locator(".celebration-effect").waitFor({ state: "detached", timeout: 6000 });
assert.equal(await page.locator(".whole-picture.visible").count(), 1);
for (const size of [4, 5, 6]) {
  await page
    .getByRole("button", { name: `${size} × ${size}`, exact: true })
    .click();
  await page.waitForFunction(
    () => JSON.parse(window.render_game_to_text()).status === "ready",
  );
  assert.equal((await state()).status, "ready");
  await page.getByRole("button", { name: "Shuffle & play" }).click();
  assert.equal(await page.locator(".tile").count(), size * size - 1);
  await page.locator(".tile.movable").first().click();
  assert.equal((await state()).moves, 1);
}
await page
  .locator("input[type=file]")
  .setInputFiles(["public/images/coast.jpg", "public/images/forest.jpg"]);
await page.waitForFunction(
  () => document.querySelectorAll(".image-option").length === 5,
);
await page.waitForFunction(
  () => JSON.parse(window.render_game_to_text()).status === "ready",
);
assert.equal((await state()).status, "ready");
await page.getByRole("button", { name: "Use this crop" }).click();
await page.getByRole("button", { name: "Select forest", exact: true }).click();
await page.getByRole("button", { name: "Shuffle & play" }).click();
await page.getByRole("button", { name: "How to play" }).click();
await page.keyboard.press("Escape");
assert.equal(await page.getByRole("dialog").count(), 0);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: "output/checks/mobile.png", fullPage: true });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
assert.deepEqual(errors, []);
console.log(
  "PASS: moves, undo, keyboard, peek, solve/reveal, stopped timer, grids, multiple uploads, help, mobile layout; no browser errors.",
);
await browser.close();
