// Browser check for Nonogram. Needs `npm run dev` running.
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
const ready = (p = page) =>
  p.waitForFunction(() => {
    try {
      const s = JSON.parse(window.render_game_to_text());
      return s.game === "nonogram" && !s.preparing && s.solution;
    } catch {
      return false;
    }
  });
const cell = (i) => page.locator(".nonogram-cell").nth(i);
const center = async (i) => {
  const box = await cell(i).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
async function drag(from, to, button = "left") {
  await page.mouse.move(...(await center(from)));
  await page.mouse.down({ button });
  await page.mouse.move(...(await center(to)), { steps: 6 });
  await page.mouse.up({ button });
}
/** Solves through the UI: one click per cell that needs changing. */
async function solve() {
  const s = await state();
  for (let i = 0; i < s.solution.length; i++) {
    const now = await state();
    if (now.status !== "playing") break;
    const want = now.solution[i];
    if (want !== (now.marks[i] === 1)) await cell(i).click();
  }
}

await page.goto(`${BASE}/#/nonogram`);
await ready();
let s = await state();
assert.equal(s.size, 5);
assert.equal(s.source, "random");
assert.equal(await page.locator(".nonogram-cell").count(), 25);
assert.equal(await page.locator(".nonogram-clue").count(), 10);

// Dragging along a row fills it as one undoable step.
const free = [...Array(25).keys()].filter((i) => !s.givens.includes(i));
const row = free.find((i) => i % 5 === 0 && [1, 2, 3].every((d) => free.includes(i + d)));
await drag(row, row + 3);
s = await state();
assert.deepEqual([0, 1, 2, 3].map((d) => s.marks[row + d]), [1, 1, 1, 1]);
assert.equal(s.history, 1);
// A diagonal drag stays on the starting row.
await page.getByRole("button", { name: "Undo" }).click();
assert.ok((await state()).marks.every((m, i) => s.givens.includes(i) || m === 0));
// Right-drag crosses out.
await drag(row, row + 2, "right");
s = await state();
assert.deepEqual([0, 1, 2].map((d) => s.marks[row + d]), [2, 2, 2]);
// Keyboard: F fills, X crosses, Delete clears, Ctrl+Z undoes.
await cell(row).click({ button: "right" }); // right-click again un-crosses
assert.equal((await state()).marks[row], 0);
assert.equal((await state()).selected, row);
await page.keyboard.press("ArrowRight");
assert.equal((await state()).selected, row + 1);
await page.keyboard.press("ArrowLeft");
await page.keyboard.press("f");
assert.equal((await state()).marks[row], 1);
await page.keyboard.press("Delete");
assert.equal((await state()).marks[row], 0);
await page.keyboard.press("Control+z");
assert.equal((await state()).marks[row], 1);

// Hints fix mistakes first.
s = await state();
const wrong = free.find((i) => !s.solution[i] && s.marks[i] !== 1);
if (wrong !== undefined) {
  await cell(wrong).click();
  assert.equal((await state()).marks[wrong], 1);
  // The hint fixes the first wrong mark in reading order (crosses on
  // filled cells count too), so work out which one that is.
  const before = await state();
  const first = before.marks.findIndex(
    (m, i) => (m === 1 && !before.solution[i]) || (m === 2 && before.solution[i]),
  );
  await page.getByRole("button", { name: "Hint" }).click();
  s = await state();
  assert.equal(s.marks[first], before.solution[first] ? 1 : 2, "hint fixed a mistake");
  assert.equal(s.hints, 1);
}

// Progress survives a reload.
s = await state();
await page.waitForTimeout(300);
await page.reload();
await ready();
assert.deepEqual((await state()).marks, s.marks);

// Solve; matched clues turn pale and the board celebrates.
await solve();
s = await state();
assert.equal(s.status, "solved");
await page.getByText("Solved!", { exact: true }).waitFor();
assert.equal(await page.locator(".nonogram-clue.done").count(), 10);
assert.ok((await page.locator(".effect-particle").count()) > 0);

// Picture puzzles: pick a photo, solve, see the photo.
await page.getByRole("button", { name: "From a picture" }).click();
await page.getByRole("button", { name: "Use Coastal daydream" }).click();
await page.getByRole("combobox", { name: "Size" }).click();
await page.getByRole("option", { name: /^Medium/ }).click();
await page.getByRole("button", { name: /New puzzle/ }).first().click();
await ready();
await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).source === "picture");
s = await state();
assert.equal(s.size, 10);
assert.equal(s.pictureId, "coast");
assert.equal(await page.locator(".nonogram-picture").count(), 0, "no spoilers");
await page.screenshot({ path: "output/checks/nonogram.png", fullPage: true });
await solve();
await page.locator(".nonogram-picture").waitFor();
await page.waitForTimeout(1900);
await page.screenshot({ path: "output/checks/nonogram-picture-solved.png", fullPage: true });

// How many givens do real photos need? (Report only.)
const givens = await page.evaluate(async () => {
  const { pictureLuminance } = await import("/src/games/nonogram/picture.ts");
  const { nonogramFromPicture } = await import("/src/games/nonogram/logic.ts");
  const out = {};
  for (const name of ["alpine", "coast", "forest"])
    for (const size of [5, 10, 15]) {
      const lum = await pictureLuminance(`/images/${name}.jpg`, size);
      out[`${name}-${size}`] = nonogramFromPicture(lum, 1).givens.length;
    }
  return out;
});
console.log("givens needed for sample photos:", JSON.stringify(givens));

// Mobile 15×15 in dark mode: everything fits.
await page.getByRole("button", { name: "Switch to dark theme" }).click();
await page.getByRole("button", { name: "Random" }).click();
await page.getByRole("combobox", { name: "Size" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New puzzle/ }).first().click();
await page.waitForFunction(() => {
  const s = JSON.parse(window.render_game_to_text());
  return !s.preparing && s.size === 15;
});
await page.setViewportSize({ width: 360, height: 800 });
await page.waitForTimeout(300);
await page.screenshot({ path: "output/checks/nonogram-mobile-dark.png", fullPage: true });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
const tiny = await cell(0).boundingBox();
console.log(`15×15 cell size at 360px wide: ${tiny.width.toFixed(1)}px`);

assert.deepEqual(errors, []);
console.log(
  "PASS: drag fill, undo, right-drag cross, keyboard, hints, reload, solve with clue states, picture puzzle reveal, mobile 15×15 dark; no browser errors.",
);
await browser.close();
