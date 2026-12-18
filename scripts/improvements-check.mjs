import { chromium } from "playwright";
import assert from "node:assert/strict";
const BASE = process.env.APP_URL ?? "http://localhost:5173";
import { solvePuzzle } from "./solve-puzzle.mjs";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.addInitScript(() => {
  // This check is about the shared effects taking turns, so garden effects
  // (and with them Sliding Picture's own 3D finish) are off.
  localStorage.setItem("piece-by-piece-garden-effects", "off");
  window.audioNotes = 0;
  const create = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function (...args) {
    window.audioNotes++;
    return create.apply(this, args);
  };
});
const state = () =>
  page.evaluate(() => JSON.parse(window.render_game_to_text()));
await page.goto(`${BASE}/#/slide`);
await page.getByRole("combobox", { name: "Shuffle difficulty" }).click();
await page.getByRole("option", { name: /^Easy/ }).click();
await page.getByRole("button", { name: "Sound off", exact: true }).click();
await page.getByRole("button", { name: "Shuffle & play" }).click();
// Let the shuffled tiles finish sliding before measuring one.
await page.waitForTimeout(400);

// Drag an adjacent tile toward the gap; a generated click must not move it twice.
const before = await state();
const tile = page.locator(".tile.movable").first();
const tileNumber = Number(
  (await tile.getAttribute("aria-label")).split(" ").at(-1),
);
const index = before.tiles.indexOf(tileNumber),
  gap = before.tiles.indexOf(0);
const box = await tile.boundingBox();
const dx = ((gap % 3) - (index % 3)) * 35;
const dy = (Math.floor(gap / 3) - Math.floor(index / 3)) * 35;
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, {
  steps: 5,
});
await page.mouse.up();
// Wait for the move to land, then make sure it stays a single move.
await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).moves > 0);
await page.waitForTimeout(200);
assert.equal((await state()).moves, 1);
await page.waitForFunction(() => window.audioNotes > 0);
const notes = await page.evaluate(() => window.audioNotes);
await page.getByRole("button", { name: "Sound on", exact: true }).click();
await page.locator(".tile.movable").first().click();
assert.equal(await page.evaluate(() => window.audioNotes), notes);

// A two-color landscape photo makes crop correctness measurable, not subjective.
const photo = await page.evaluate(() => {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 400;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "red";
  ctx.fillRect(0, 0, 400, 400);
  ctx.fillStyle = "blue";
  ctx.fillRect(400, 0, 400, 400);
  return canvas.toDataURL("image/png").split(",")[1];
});
await page.locator("input[type=file]").setInputFiles([
  {
    name: "landscape.png",
    mimeType: "image/png",
    buffer: Buffer.from(photo, "base64"),
  },
]);
await page.getByRole("dialog", { name: "Crop picture" }).waitFor();
await page.getByLabel("Horizontal position").fill("100");
await page.screenshot({
  path: "output/checks/crop-editor.png",
  fullPage: true,
});
await page.getByRole("button", { name: "Use this crop" }).click();
const crop = await page.locator(".whole-picture").evaluate(async (image) => {
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, 1, 1);
  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    color: [...ctx.getImageData(0, 0, 1, 1).data],
  };
});
assert.equal(crop.width, crop.height);
assert.ok(crop.color[2] > 240 && crop.color[0] < 10);
await page.getByRole("button", { name: "Shuffle & play" }).click();
await page.locator(".tile.movable").first().click();
const saved = await state();
await page.waitForTimeout(200);
await page.reload();
await page.waitForFunction(
  () => typeof window.render_game_to_text === "function",
);
assert.deepEqual((await state()).tiles, saved.tiles);
assert.equal((await state()).moves, saved.moves);
assert.equal((await state()).imageId, saved.imageId);
assert.equal(
  await page.getByRole("combobox", { name: "Shuffle difficulty" }).innerText(),
  "Easy · A few moves from home",
);
assert.equal(await page.locator(".image-option").count(), 4);
await page.getByTitle("Undo last move").click();
assert.equal((await state()).moves, saved.moves + 1);
await page.getByRole("button", { name: "Crop picture", exact: true }).click();
await page.keyboard.press("Escape");
assert.equal((await state()).status, "playing");

// Replay, next picture, and successful sound all follow real completed games.
await page.getByRole("button", { name: "Sound off", exact: true }).click();
await solvePuzzle(page);
await page.waitForTimeout(250);
assert.ok(await page.evaluate(() => window.audioNotes >= 4));
const firstEffect = await page.locator(".celebration-effect").getAttribute("data-effect");
await page.getByRole("button", { name: "Play again", exact: true }).click();
assert.equal((await state()).status, "playing");
assert.equal((await state()).moves, 0);
assert.equal(await page.locator(".celebration-effect").count(), 0);
await solvePuzzle(page);
// Each solve plays a different effect from the one before.
assert.notEqual(await page.locator(".celebration-effect").getAttribute("data-effect"), firstEffect);
await page.getByRole("button", { name: "Next picture", exact: true }).click();
assert.notEqual((await state()).imageId, saved.imageId);
assert.equal((await state()).status, "ready");
await page.getByRole("combobox", { name: "Shuffle difficulty" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: "Shuffle & play" }).click();
await page.getByRole("combobox", { name: "Shuffle difficulty" }).click();
await page.getByRole("option", { name: /^Medium/ }).click();
assert.equal((await state()).status, "playing");
await page.getByRole("button", { name: "Switch to light theme" }).click();
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({
  path: "output/checks/improved-mobile.png",
  fullPage: true,
});
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
assert.deepEqual(errors, []);

// Actual touch input checks both direction rejection and a successful swipe.
const touch = await browser.newContext({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
});
const touchPage = await touch.newPage();
await touchPage.goto(`${BASE}/#/slide`);
await touchPage.getByRole("button", { name: "Shuffle & play" }).click();
const touchTile = touchPage.locator(".tile.movable").first();
await touchTile.scrollIntoViewIfNeeded();
const touchBox = await touchTile.boundingBox();
const touchState = await touchPage.evaluate(() =>
  JSON.parse(window.render_game_to_text()),
);
const touchNumber = Number(
  (await touchTile.getAttribute("aria-label")).split(" ").at(-1),
);
const touchIndex = touchState.tiles.indexOf(touchNumber),
  touchGap = touchState.tiles.indexOf(0);
const tx = ((touchGap % 3) - (touchIndex % 3)) * 28;
const ty = (Math.floor(touchGap / 3) - Math.floor(touchIndex / 3)) * 28;
const cdp = await touch.newCDPSession(touchPage);
async function swipeTouch(direction) {
  const x = touchBox.x + touchBox.width / 2,
    y = touchBox.y + touchBox.height / 2;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + tx * direction, y: y + ty * direction }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}
await swipeTouch(-1);
assert.equal(
  await touchPage.evaluate(
    () => JSON.parse(window.render_game_to_text()).moves,
  ),
  0,
);
await swipeTouch(1);
assert.equal(
  await touchPage.evaluate(
    () => JSON.parse(window.render_game_to_text()).moves,
  ),
  1,
);
await touch.close();

// Storage failures must leave the app usable and explain that saving is unavailable.
const blocked = await browser.newPage();
await blocked.addInitScript(() => {
  indexedDB.open = () => {
    throw new Error("Blocked");
  };
});
await blocked.goto(`${BASE}/#/slide`);
await blocked
  .getByText("Saving unavailable. Keep this tab open to keep your progress.")
  .waitFor();
await blocked.getByRole("button", { name: "Shuffle & play" }).click();
assert.equal(await blocked.locator(".tile").count(), 8);
console.log(
  "PASS: swipe, sound/mute, exact crop pixels, image/game/undo persistence, difficulty, replay/next, mobile light theme, storage failure fallback.",
);
await browser.close();
