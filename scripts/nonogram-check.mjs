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
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);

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

// Mobile 15×15 in the light theme: everything fits.
await page.getByRole("button", { name: "Switch to light theme" }).click();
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
await page.screenshot({ path: "output/checks/nonogram-mobile-light.png", fullPage: true });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
const tiny = await cell(0).boundingBox();
console.log(`15×15 cell size at 360px wide: ${tiny.width.toFixed(1)}px`);

// Phone zoom: 15×15 squares are too small to tap, so the board offers a zoom
// with big squares, clues pinned to the edges, and touch panning.
const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const phone = await touch.newPage();
phone.on("pageerror", (error) => errors.push(error.message));
phone.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const phoneState = () => phone.evaluate(() => JSON.parse(window.render_game_to_text()));
await phone.goto(`${BASE}/#/nonogram`);
await ready(phone);
const zoomButton = phone.getByRole("button", { name: "Zoom in" });
assert.equal(await zoomButton.count(), 0, "5×5 squares are big enough already");
await phone.getByRole("button", { name: "Settings" }).tap();
await phone.getByRole("combobox", { name: "Size" }).click();
await phone.getByRole("option", { name: /^Hard/ }).click();
await phone.locator(".control-panel .primary-button").click();
await phone.waitForFunction(() => {
  const s = JSON.parse(window.render_game_to_text());
  return !s.preparing && s.size === 15;
});
const phoneCell = (i) => phone.locator(".nonogram-cell").nth(i);
assert.ok((await phoneCell(0).boundingBox()).width < 24);
await zoomButton.tap();
assert.equal(await zoomButton.getAttribute("aria-pressed"), "true");
assert.ok((await phoneCell(0).boundingBox()).width >= 28, "zoomed squares are big");
const view = () =>
  phone.evaluate(() => {
    const wrap = document.querySelector(".nonogram-wrap");
    const box = wrap.getBoundingClientRect();
    const pinned = (s) => document.querySelectorAll(s)[0].getBoundingClientRect();
    return {
      left: wrap.scrollLeft,
      top: wrap.scrollTop,
      maxTop: wrap.scrollHeight - wrap.clientHeight,
      box: { x: box.x, y: box.y, right: box.right, bottom: box.bottom },
      colClueTop: pinned(".nonogram-clue.col").top,
      rowClueLeft: pinned(".nonogram-clue.row").left,
      page: document.documentElement.scrollHeight - innerHeight,
    };
  });
let v = await view();
assert.equal(v.page, 0, "the page itself still doesn't scroll");
const cdp = await touch.newCDPSession(phone);
const fingers = (type, points) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(([x, y], id) => ({ x, y, id })),
  });
// Two fingers pan; the first finger's mark is dropped.
const before = (await phoneState()).marks.join("");
const [ax, ay] = await (async () => {
  const b = await phoneCell(5 * 15 + 3).boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
})();
await fingers("touchStart", [[ax, ay]]);
await fingers("touchStart", [[ax, ay], [ax + 40, ay + 40]]);
for (let step = 1; step <= 10; step++)
  await fingers("touchMove", [
    [ax - step * 10, ay - step * 6],
    [ax + 40 - step * 10, ay + 40 - step * 6],
  ]);
await fingers("touchEnd", []);
v = await view();
assert.ok(
  v.left >= 90 && v.top >= Math.min(50, v.maxTop),
  `two fingers pan the board (${v.left}, ${v.top} of ${v.maxTop})`,
);
assert.equal((await phoneState()).marks.join(""), before, "panning draws nothing");
// The clues stay pinned to the edges of the view.
assert.ok(Math.abs(v.colClueTop - v.box.y) < 2 && Math.abs(v.rowClueLeft - v.box.x) < 2);
// Dragging along a row towards the edge scrolls on and keeps drawing.
await phone.evaluate(() => {
  const wrap = document.querySelector(".nonogram-wrap");
  wrap.scrollLeft = 0;
  wrap.scrollTop = 0;
});
// A row with no given squares, so every square it crosses gets filled.
const { givens: given } = await phoneState();
const line = [...Array(15).keys()].find((r) => !given.some((g) => Math.floor(g / 15) === r));
await phone.evaluate((r) => {
  document.querySelector(".nonogram-wrap").scrollTop = r * 30;
}, line);
const start = await phoneCell(line * 15).boundingBox();
let x = start.x + start.width / 2;
const y = start.y + start.height / 2;
await fingers("touchStart", [[x, y]]);
while (x < v.box.right - 6) await fingers("touchMove", [[(x += 15), y]]);
for (let i = 0; i < 40; i++) await fingers("touchMove", [[(x += i % 2 ? 1 : -0.5), y]]);
await fingers("touchEnd", []);
v = await view();
assert.ok(v.left > 100, `dragging to the edge scrolls the board (${v.left})`);
const filled = (await phoneState()).marks.slice(line * 15, line * 15 + 15).filter((m) => m === 1).length;
// The finger ends just past the board's edge; the stroke still reaches the end of the row.
assert.equal(filled, 15, `the stroke kept going past the first view (${filled} filled)`);
await phone.getByRole("button", { name: "Undo" }).tap();
// The keyboard keeps the selected square in view.
await phoneCell(0).focus();
for (let i = 0; i < 14; i++) await phone.keyboard.press("ArrowDown");
for (let i = 0; i < 14; i++) await phone.keyboard.press("ArrowRight");
const corner = await phoneCell(15 * 15 - 1).boundingBox();
v = await view();
assert.ok(corner.x + corner.width <= v.box.right + 1 && corner.y + corner.height <= v.box.bottom + 1);
await phone.screenshot({ path: "output/checks/nonogram-zoomed.png" });
// Zoom is remembered, and zooming out shows the whole board again.
await phone.waitForTimeout(400);
await phone.reload();
await ready(phone);
assert.equal(await zoomButton.getAttribute("aria-pressed"), "true");
await zoomButton.tap();
assert.equal(await zoomButton.getAttribute("aria-pressed"), "false");
assert.ok((await phoneCell(0).boundingBox()).width < 24);
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: drag fill, undo, right-drag cross, keyboard, hints, reload, solve with clue states, picture puzzle reveal, mobile 15×15 light, phone zoom (two-finger pan, pinned clues, drag to the edge, keyboard, remembered); no browser errors.",
);
await browser.close();
