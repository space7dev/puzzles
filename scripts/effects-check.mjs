// Browser check for the garden effects switch (the 3D backdrop and the blossom finish).
import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const errors = [];

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 360, height: 740 },
]) {
  const page = await browser.newPage({ viewport });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const toggle = page.getByRole("button", { name: "Garden effects" });
  const backdrops = () => page.locator(".garden-backdrop").count();

  // On by default, with the backdrop behind the page.
  await page.goto(`${BASE}/#/`);
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  assert.equal(await backdrops(), 1);

  // The switch fits in the header, and the header still fits the screen.
  const box = await toggle.boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= viewport.width, "switch is on screen");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "no sideways scroll");

  // Off: no backdrop, and it stays off after a reload and on puzzle pages.
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  assert.equal(await backdrops(), 0);
  await page.reload();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  assert.equal(await backdrops(), 0);
  await page.goto(`${BASE}/#/sudoku`);
  await toggle.waitFor();
  assert.equal(await backdrops(), 0);

  // Keyboard: back on with Enter, and it's remembered.
  await toggle.focus();
  await page.keyboard.press("Enter");
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  assert.equal(await backdrops(), 1);
  await page.reload();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  await page.close();
}

await browser.close();
assert.deepEqual(errors, []);
console.log(
  "PASS: garden effects on by default, off removes the backdrop, remembered after reload and on puzzle pages, keyboard, fits the header on desktop and phone; no browser errors.",
);
