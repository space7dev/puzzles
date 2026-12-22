// Every page fits the window: no page scrolling on desktops, laptops, tablets
// and phones, the game settings never overflow, and each board is as big as
// the room allows. On phones the settings open as a sheet.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const BASE = process.env.APP_URL ?? "http://localhost:5173";

const routes = ["", "stats", "your-garden", "slide", "jigsaw", "sudoku", "cages", "garden", "mines", "nonogram", "pipes", "dots", "bridges", "light", "sums", "words"];
const sizes = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [375, 667],
  [360, 640],
];

const browser = await chromium.launch({ headless: true });
const errors = [];
for (const [width, height] of sizes) {
  const phone = width < 700;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  for (const route of routes) {
    await page.goto(`${BASE}/#/${route}`);
    await page.waitForLoadState("networkidle");
    if (route && route !== "stats" && route !== "your-garden") await page.locator(".board-fit .board-frame").waitFor();
    await page.waitForTimeout(300);
    const where = `${route || "home"} at ${width}×${height}`;
    const result = await page.evaluate(() => {
      const panel = document.querySelector(".control-panel");
      const frame = document.querySelector(".board-fit > .board-frame")?.getBoundingClientRect();
      const room = document.querySelector(".board-fit")?.getBoundingClientRect();
      const main = document.querySelector("main").getBoundingClientRect();
      // Anything (outside a panel that scrolls on its own) poking out of the page?
      let below = 0;
      for (const element of document.querySelectorAll("main *")) {
        if (element.closest("svg, .control-panel, .stats-game")) continue;
        const box = element.getBoundingClientRect();
        if (box.height) below = Math.max(below, box.bottom - main.bottom, box.right - main.right);
      }
      return {
        scroll: document.documentElement.scrollHeight - innerHeight,
        wide: document.documentElement.scrollWidth - innerWidth,
        panel: panel && getComputedStyle(panel).display !== "none" ? panel.scrollHeight - panel.clientHeight : 0,
        below: Math.round(below),
        // The board touches the room's edges on at least one side.
        fills: frame && room ? Math.min(room.width - frame.width, room.height - frame.height) : 0,
      };
    });
    assert.equal(result.scroll, 0, `${where}: the page scrolls`);
    assert.equal(result.wide, 0, `${where}: the page is too wide`);
    assert.ok(result.panel <= 0, `${where}: the settings overflow by ${result.panel}px`);
    assert.ok(result.below <= 0, `${where}: something sticks out by ${result.below}px`);
    assert.ok(result.fills < 2, `${where}: the board doesn't use its room`);
  }
  await context.close();
}

// Phones: Settings opens a sheet; Done, Escape and the backdrop close it, and
// keys don't reach the game while it's open.
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
await page.goto(`${BASE}/#/sudoku`);
await page.locator(".sudoku-cell").first().waitFor();
const difficulty = page.getByRole("combobox", { name: "Difficulty" });
assert.equal(await difficulty.isVisible(), false);
const settings = page.getByRole("button", { name: "Settings" });
await settings.tap();
assert.equal(await difficulty.isVisible(), true);
assert.equal(await settings.getAttribute("aria-expanded"), "true");
await page.getByRole("button", { name: "Done" }).tap();
assert.equal(await difficulty.isVisible(), false);
await settings.tap();
await page.keyboard.press("Escape");
assert.equal(await difficulty.isVisible(), false);
await settings.tap();
await page.locator(".settings-scrim").click({ position: { x: 20, y: 830 } });
assert.equal(await difficulty.isVisible(), false);
// Typing a digit with the sheet open leaves the selected cell alone.
const game = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const empty = (await game()).puzzle.findIndex((v) => !v);
await page.locator(".sudoku-cell").nth(empty).tap();
await settings.tap();
await page.keyboard.press("5");
await page.getByRole("button", { name: "Done" }).tap();
assert.equal((await game()).entries[empty], 0);
await page.keyboard.press("5");
assert.equal((await game()).entries[empty], 5);
await page.screenshot({ path: "output/checks/layout-phone.png" });

// A wider window closes the sheet and shows the settings beside the board.
await settings.tap();
await page.setViewportSize({ width: 1280, height: 800 });
await page.waitForTimeout(200);
assert.equal(await page.locator(".settings-bar").count(), 0);
assert.equal(await difficulty.isVisible(), true);

// Sliding Picture's start button is on the board on phones, where the settings are hidden.
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/#/slide`);
await page.getByRole("button", { name: "Shuffle & play" }).tap();
await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).status === "playing");
await context.close();

assert.deepEqual(errors, []);
console.log(
  `PASS: no scrolling on ${routes.length} pages at ${sizes.length} screen sizes, settings fit, boards fill their room, phone settings sheet (Done, Escape, backdrop, resize), phone start button; no browser errors.`,
);
await browser.close();
