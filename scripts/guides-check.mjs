// Browser check for the in-app player guides. Needs `npm run dev` running.
// APP_URL overrides the default http://localhost:5173.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
fs.mkdirSync("output/checks", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
const watch = (p) => {
  p.on("pageerror", (error) => errors.push(error.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
};
watch(page);
const games = [
  ["slide", "Sliding Picture"],
  ["jigsaw", "Jigsaw"],
  ["sudoku", "Sudoku"],
  ["cages", "Math Cages"],
  ["garden", "Garden Plots"],
  ["mines", "Mine Finder"],
  ["nonogram", "Nonogram"],
  ["pipes", "Pipe Connect"],
  ["dots", "Link the Dots"],
  ["bridges", "Number Bridges"],
  ["light", "Lamplight"],
  ["sums", "Cross Sums"],
  ["words", "Word Search"],
];
const dialog = (p = page) => p.getByRole("dialog");
const title = (p = page) => dialog(p).locator("h1");
const guideButton = (p = page) => p.getByRole("button", { name: "Guide", exact: true });

// Every game page has a Guide button that opens its own guide.
for (const [id, name] of games) {
  await page.goto(`${BASE}/#/${id}`);
  await guideButton().click();
  await title().waitFor();
  assert.equal(await title().innerText(), name, `${id} opens its guide`);
  assert.equal(await dialog().getAttribute("aria-labelledby"), "guide-title");
  assert.ok((await dialog().locator("h2").count()) >= 3, `${name} guide has its sections`);
  await page.keyboard.press("Escape");
  await dialog().waitFor({ state: "detached" });
}

// While a guide is open, the game ignores the keyboard; closing gives it back.
await page.goto(`${BASE}/#/sudoku`);
await page.waitForFunction(() => {
  try {
    const s = JSON.parse(window.render_game_to_text());
    return s.game === "sudoku" && !s.preparing && s.puzzle;
  } catch {
    return false;
  }
});
const empty = await page.evaluate(() => JSON.parse(window.render_game_to_text()).puzzle.findIndex((v) => !v));
await page.locator(".sudoku-cell").nth(empty).click();
await guideButton().click();
await title().waitFor();
await page.keyboard.press("5");
assert.equal(await page.evaluate((i) => JSON.parse(window.render_game_to_text()).entries[i], empty), 0);
// Tab stays inside the dialog.
for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
assert.ok(await dialog().evaluate((d) => d.contains(document.activeElement)), "focus stays in the guide");

// Links between guides, and Back.
await dialog().getByRole("button", { name: "All guides" }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Piece by Piece: puzzle guides");
await dialog().getByRole("button", { name: "Math Cages" }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Math Cages");
assert.equal(await dialog().evaluate((d) => d.scrollTop), 0, "a new guide starts at the top");
await dialog().getByRole("button", { name: "Back" }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Piece by Piece: puzzle guides");
await dialog().getByRole("button", { name: "Back" }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Sudoku");
assert.equal(await dialog().getByRole("button", { name: "Back" }).count(), 0);
await page.screenshot({ path: "output/checks/guide.png" });
await dialog().getByRole("button", { name: "Close guide" }).click();
await dialog().waitFor({ state: "detached" });
await page.keyboard.press("5");
assert.equal(await page.evaluate((i) => JSON.parse(window.render_game_to_text()).entries[i], empty), 5, "keys work again");

// "How to play" links to the full guide; on the home screen, to the index.
await page.getByRole("button", { name: /How to play/ }).click();
await page.getByRole("button", { name: "Read the full guide" }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Sudoku");
await page.keyboard.press("Escape");
await page.goto(`${BASE}/#/`);
await page.getByRole("button", { name: /How to play/ }).click();
await page.getByRole("button", { name: "Read the puzzle guides" }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Piece by Piece: puzzle guides");
await page.keyboard.press("Escape");

// Phone: the top bar fits, and every guide's diagrams and tables fit or scroll inside the guide.
const phone = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
watch(phone);
for (const [id, name] of games) {
  await phone.goto(`${BASE}/#/${id}`);
  await guideButton(phone).tap();
  await phone.waitForFunction((n) => document.querySelector('[role="dialog"] h1')?.textContent === n, name);
  const fits = await phone.evaluate(() => {
    const modal = document.querySelector(".guide-modal");
    const tooWide = [...modal.querySelectorAll("pre")].filter((pre) => pre.scrollWidth > pre.clientWidth + 1).length;
    return {
      page: document.documentElement.scrollWidth <= innerWidth,
      modal: modal.scrollWidth <= modal.clientWidth + 1,
      diagramsNeedScrolling: tooWide,
    };
  });
  assert.ok(fits.page && fits.modal, `${name} guide fits a phone`);
  assert.equal(fits.diagramsNeedScrolling, 0, `${name} diagrams fit a phone without sideways scrolling`);
  if (id === "garden") await phone.screenshot({ path: "output/checks/guide-mobile.png" });
}
await phone.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: guide button on all 13 games, keys blocked while open, focus trap, links between guides with Back, How to play → guide, home → index, phone layout and diagrams; no browser errors.",
);
await browser.close();
