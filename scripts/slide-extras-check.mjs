// Browser check for Sliding Picture keyboard manners, uploads on plain-http
// pages, and removing pictures. Needs `npm run dev` running.
// APP_URL overrides the default http://localhost:5173.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1200, height: 700 } });
// Pretend to be a phone on the LAN: plain http has no crypto.randomUUID.
await context.addInitScript(() => {
  Object.defineProperty(Crypto.prototype, "randomUUID", { value: undefined });
});
const errors = [];
const watch = (p) => {
  p.on("pageerror", (error) => errors.push(error.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
};
const page = await context.newPage();
watch(page);
const state = (p = page) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
/** Whether the puzzle keeps a key press from the browser. */
const prevented = (key, modifiers = {}) =>
  page.evaluate(
    ([key, modifiers]) => {
      const event = new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...modifiers });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    },
    [key, modifiers],
  );

await page.goto(`${BASE}/#/slide`);
await page.locator(".image-option").first().waitFor();
assert.equal(await page.evaluate(() => typeof crypto.randomUUID), "undefined");

// Before shuffling, arrow keys belong to the page (scrolling).
await page.getByRole("button", { name: /Shuffle & play/ }).waitFor();
assert.equal((await state()).status, "ready");
assert.equal(await prevented("ArrowDown"), false, "arrows scroll before play");
await page.getByRole("button", { name: /Shuffle & play/ }).click();
assert.equal(await prevented("ArrowDown"), true, "arrows move tiles during play");
assert.equal(await prevented("ArrowDown", { ctrlKey: true }), false, "Ctrl+arrow is left alone");
// Ctrl+F is the browser's find, not fullscreen.
const moves = (await state()).moves;
await page.keyboard.press("Control+f");
assert.equal(await page.evaluate(() => document.fullscreenElement), null);
assert.equal(await prevented("f", { ctrlKey: true }), false);
assert.equal((await state()).moves, moves);

// Upload works without crypto.randomUUID.
const photo = fs.readFileSync("public/images/coast.jpg");
const upload = (p, name) =>
  p.locator("input[type=file]").setInputFiles([{ name, mimeType: "image/jpeg", buffer: photo }]);
await upload(page, "lan-photo.jpg");
await page.getByRole("button", { name: "Use this crop" }).click();
assert.equal(await page.locator(".image-option").count(), 4);
const uploaded = await page.locator(".image-option.selected img").getAttribute("alt");
assert.equal(uploaded, "lan-photo");
await page.waitForTimeout(400);

// A second, soon-stale tab still has the upload in its library.
const stale = await context.newPage();
watch(stale);
await stale.goto(`${BASE}/#/slide`);
await stale.locator(".image-option").nth(3).waitFor();

// Removing asks twice, then the next picture is selected; samples can't be removed.
const remove = page.locator(".remove-picture");
await remove.click();
await page.getByRole("button", { name: "Really remove?" }).waitFor();
assert.equal(await page.locator(".image-option").count(), 4);
await remove.click();
assert.equal(await page.locator(".image-option").count(), 3);
assert.equal(await page.locator(".image-option.selected").count(), 1);
assert.equal(await page.locator(".remove-picture").count(), 0, "sample pictures have no remove button");
await page.waitForTimeout(400);

// The stale tab saves its library (by adding a picture); the removed one stays gone.
await upload(stale, "second-photo.jpg");
await stale.getByRole("button", { name: "Use this crop" }).click();
await stale.waitForTimeout(400);
await page.reload();
await page.locator(".image-option").first().waitFor();
const names = await page.locator(".image-option img").evaluateAll((images) => images.map((i) => i.alt));
assert.equal(names.length, 4);
assert.ok(names.includes("second-photo"));
assert.ok(!names.includes("lan-photo"), "a stale tab can't bring back a removed picture");

assert.deepEqual(errors, []);
console.log(
  "PASS: arrows scroll until play, Ctrl shortcuts left alone, upload without randomUUID, remove picture (two taps), stale tab can't restore it; no browser errors.",
);
await browser.close();
