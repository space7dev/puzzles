// Browser check for Jigsaw. Needs `npm run dev` running.
// APP_URL overrides the default http://localhost:5173.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
fs.mkdirSync("output/checks", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
const errors = [];
const watch = (p) => {
  p.on("pageerror", (error) => errors.push(error.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
};
watch(page);
const state = (p = page) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
const ready = (p = page, size) =>
  p.waitForFunction(
    (n) => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.game === "jigsaw" && s.pieces && (!n || s.size === n);
      } catch {
        return false;
      }
    },
    size,
    { timeout: 30000 },
  );
/** Where a piece's square is drawn, in board units (same rule as the game). */
const unitsOf = (s, i) => (s.pieces[i].placed ? [i % s.size, Math.floor(i / s.size)] : [s.pieces[i].x, s.pieces[i].y]);
const inTray = (s, p) =>
  p.x + 0.5 >= s.layout.tray.x &&
  p.x + 0.5 <= s.layout.tray.x + s.layout.tray.w &&
  p.y + 0.5 >= s.layout.tray.y &&
  p.y + 0.5 <= s.layout.tray.y + s.layout.tray.h;
/** Screen point for board units. */
const screen = async (p, s, [x, y]) => {
  const box = await p.locator(".jigsaw-board").boundingBox();
  const unit = box.width / s.size;
  return [box.x + x * unit, box.y + y * unit];
};
const topLoose = (s) => s.order.filter((i) => !s.pieces[i].placed).at(-1);
/** Drags the top piece of the pile so its square's top-left lands at `to` (board units). */
const dragTop = async (to, p = page) => {
  const s = await state(p);
  const i = topLoose(s);
  const [x, y] = unitsOf(s, i);
  const from = await screen(p, s, [x + 0.5, y + 0.5]);
  const target = await screen(p, s, [to(i, s)[0] + 0.5, to(i, s)[1] + 0.5]);
  await p.mouse.move(...from);
  await p.mouse.down();
  await p.mouse.move(...target, { steps: 8 });
  await p.mouse.up();
  return i;
};
const home = (i, s) => [i % s.size, Math.floor(i / s.size)];

await page.goto(`${BASE}/#/jigsaw`);
await ready();
let s = await state();
assert.equal(s.size, 4);
assert.equal(await page.locator(".jigsaw-piece").count(), 16);
assert.equal(await page.title(), "Jigsaw — Piece by Piece");
assert.equal(s.layout.wide, true, "tray beside the board on a wide screen");
assert.ok(s.pieces.every((p) => !p.placed && inTray(s, p)));
assert.equal(await page.locator(".jigsaw-guide").count(), 1);

// Drag a piece home: it snaps in, even when dropped a little off.
let piece = await dragTop((i, st) => [home(i, st)[0] + 0.2, home(i, st)[1] - 0.15]);
s = await state();
assert.ok(s.pieces[piece].placed);
assert.match(await page.locator(".stat", { hasText: "PLACED" }).innerText(), /1\s*\/16/);

// Dropped away from home, it waits on the board where it was left.
piece = await dragTop((i, st) => (home(i, st)[0] < 2 ? [3, 3] : [0, 0]));
s = await state();
assert.equal(s.pieces[piece].placed, false);
assert.ok(s.pieces[piece].x + 0.5 < s.size && s.pieces[piece].y + 0.5 < s.size, "left on the board");
assert.equal(topLoose(s), piece, "the piece just moved is on top");

// Keyboard: N picks a piece, arrows nudge it.
// (The piece just dragged is already picked, so N moves on to the one below it.)
let pile = s.order.filter((i) => !s.pieces[i].placed);
assert.equal(s.selected, pile.at(-1));
await page.keyboard.press("n");
s = await state();
assert.equal(s.selected, pile.at(-2));
await page.keyboard.press("Shift+n");
assert.equal((await state()).selected, pile.at(-1), "Shift+N goes back up");
s = await state();
// Move towards the middle of the board, so there's always room (and no snapping home by chance).
const before = unitsOf(s, s.selected);
const down = before[1] < s.size / 2 ? 1 : -1;
await page.keyboard.press(down > 0 ? "Shift+ArrowDown" : "Shift+ArrowUp");
s = await state();
const after = unitsOf(s, s.selected);
// (A nudge may also fit it onto a neighbour, which lines it up by a fraction.)
const fitted = (st, i) => st.pieces[i].placed || st.order.some((k) => k !== i && !st.pieces[k].placed && st.groups[k] === st.groups[i]);
assert.ok(Math.abs(after[1] - before[1] - down) < 1e-9 || fitted(s, s.selected), "Shift+arrow moves a whole piece");
const right = after[0] < s.size / 2 ? 1 : -1;
await page.keyboard.press(right > 0 ? "ArrowRight" : "ArrowLeft");
s = await state();
assert.ok(Math.abs(unitsOf(s, s.selected)[0] - after[0] - right * 0.25) < 1e-9 || fitted(s, s.selected), "an arrow moves a quarter piece");

// Fitting pieces together: put the top piece on the board, away from its home,
// then bring one of its neighbours alongside with the keyboard.
s = await state();
const t = topLoose(s);
const th = home(t, s);
const spot = [th[0] < 2 ? 2.2 : 0.8, th[1] < 2 ? 2.3 : 0.7];
await dragTop(() => spot);
s = await state();
const ts = [s.pieces[t].x, s.pieces[t].y];
const n = s.size;
// A loose neighbour whose spot next to it is inside the play area.
const wantFor = (k) => [ts[0] + (k % n) - (t % n), ts[1] + Math.floor(k / n) - Math.floor(t / n)];
const { view } = s.layout;
const j = [t - 1, t + 1, t - n, t + n].find((k) => {
  if (k < 0 || k >= n * n || s.pieces[k].placed || s.groups[k] === s.groups[t]) return false;
  if (Math.abs((k % n) - (t % n)) + Math.abs(Math.floor(k / n) - Math.floor(t / n)) !== 1) return false;
  const [wx, wy] = wantFor(k);
  return wx >= view.x && wx <= view.x + view.w - 1 && wy >= view.y && wy <= view.y + view.h - 1;
});
assert.ok(j !== undefined, "the top piece has a loose neighbour with room beside it");
const want = wantFor(j);
for (let k = 0; k < 4 * n * n && (await state()).selected !== j; k++) await page.keyboard.press("n");
assert.equal((await state()).selected, j);
const jh = home(j, s);
for (let k = 0; k < 120; k++) {
  s = await state();
  if (s.groups[j] === s.groups[t]) break;
  const [x, y] = unitsOf(s, j);
  const dx = want[0] - x;
  const dy = want[1] - y;
  // Step along the longer way, unless that would pass right over the piece's own home.
  const steps = [
    [Math.sign(dx) * (Math.abs(dx) > 1 ? 1 : 0.25), 0, dx > 0 ? "ArrowRight" : "ArrowLeft", Math.abs(dx) > 1],
    [0, Math.sign(dy) * (Math.abs(dy) > 1 ? 1 : 0.25), dy > 0 ? "ArrowDown" : "ArrowUp", Math.abs(dy) > 1],
  ].filter(([sx, sy]) => sx || sy);
  if (Math.abs(dy) > Math.abs(dx)) steps.reverse();
  const safe = steps.find(([sx, sy]) => Math.abs(x + sx - jh[0]) > 0.35 || Math.abs(y + sy - jh[1]) > 0.35) ?? steps[0];
  await page.keyboard.press((safe[3] ? "Shift+" : "") + safe[2]);
}
s = await state();
assert.equal(s.groups[j], s.groups[t], `the neighbour fitted on: t=${t} ${JSON.stringify(s.pieces[t])} j=${j} ${JSON.stringify(s.pieces[j])} want=${want} group(j)=${s.order.filter((k) => s.groups[k] === s.groups[j])}`);
assert.ok(Math.abs(s.pieces[j].x - s.pieces[t].x - ((j % n) - (t % n))) < 1e-9, "and lined up exactly");
assert.equal(await page.locator(".jigsaw-piece.joined").count() >= 2, true);
await page.screenshot({ path: "output/checks/jigsaw-joined.png" });
// Dragging one piece carries the other, and the pair goes home together.
const placedNow = s.pieces.filter((p) => p.placed).length;
const grab = await screen(page, s, [s.pieces[t].x + 0.5, s.pieces[t].y + 0.5]);
const drop = await screen(page, s, [th[0] + 0.6, th[1] + 0.4]);
await page.mouse.move(...grab);
await page.mouse.down();
await page.mouse.move(...drop, { steps: 10 });
await page.mouse.up();
s = await state();
assert.ok(s.pieces[t].placed && s.pieces[j].placed, "the pair went home together");
assert.ok(s.pieces.filter((p) => p.placed).length >= placedNow + 2);

// Tidy tray gathers every single loose piece into the tray (fitted groups stay put).
await page.getByRole("button", { name: /Tidy tray/ }).click();
s = await state();
assert.ok(s.pieces.every((p, i) => p.placed || inTray(s, p) || fitted(s, i)));
await page.screenshot({ path: "output/checks/jigsaw.png", fullPage: true });

// A hint places one piece.
const placedBefore = s.pieces.filter((p) => p.placed).length;
await page.getByRole("button", { name: "Hint" }).click();
s = await state();
assert.equal(s.hints, 1);
assert.ok(s.pieces.filter((p) => p.placed).length > placedBefore);

// The picture guide can be turned off.
await page.getByRole("switch", { name: "Picture guide" }).click();
assert.equal(await page.locator(".jigsaw-guide").count(), 0);

// Progress survives a reload.
await page.waitForTimeout(400);
await page.reload();
await ready();
assert.deepEqual((await state()).pieces, s.pieces);

// Finish it by hand.
for (let k = 0; k < 20 && (await state()).status === "playing"; k++) await dragTop(home);
s = await state();
assert.equal(s.status, "solved");
await page.getByText("Complete!", { exact: true }).waitFor();
// A finish plays: the shared effects, or (with WebGL) the puzzle's own 3D finish.
assert.ok((await page.locator(".effect-particle, .solve-stage").count()) > 0);
await page.waitForTimeout(1000);
await page.screenshot({ path: "output/checks/jigsaw-solved.png", fullPage: true });

// A hard jigsaw of another picture.
await page.getByRole("button", { name: /^Use / }).nth(1).click();
await page.getByRole("combobox", { name: "Pieces" }).click();
await page.getByRole("option", { name: /^Hard/ }).click();
await page.getByRole("button", { name: /New jigsaw/ }).first().click();
await ready(page, 8);
s = await state();
assert.equal(await page.locator(".jigsaw-piece").count(), 64);
assert.equal(s.pictureId, "coast");
await page.getByRole("button", { name: /Tidy tray/ }).click();
await page.screenshot({ path: "output/checks/jigsaw-hard.png", fullPage: true });

// Home screen card and daily entry.
await page.getByRole("link", { name: "All puzzles" }).click();
await page.locator(".game-card-status").first().waitFor();
assert.match(await page.locator(".game-card", { hasText: "Jigsaw" }).innerText(), /In progress/);
assert.equal(await page.locator(".game-card", { hasText: "Jigsaw" }).locator(".game-card-daily").count(), 1);

// Phone: the tray goes under the board; a touch drag places a piece; the layout fits.
const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 800 } });
const phone = await touch.newPage();
watch(phone);
await phone.goto(`${BASE}/#/jigsaw`);
await ready(phone);
let ps = await state(phone);
assert.equal(ps.layout.wide, false, "tray below the board on a phone");
await phone.locator(".jigsaw-board").scrollIntoViewIfNeeded();
ps = await state(phone);
const i = topLoose(ps);
const [fx, fy] = await screen(phone, ps, unitsOf(ps, i).map((v) => v + 0.5));
const [tx, ty] = await screen(phone, ps, home(i, ps).map((v) => v + 0.5));
const cdp = await touch.newCDPSession(phone);
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: fx, y: fy }] });
for (let k = 1; k <= 8; k++)
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: fx + ((tx - fx) * k) / 8, y: fy + ((ty - fy) * k) / 8 }],
  });
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await phone.waitForTimeout(150);
assert.ok((await state(phone)).pieces[i].placed, "touch drag places a piece");
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await phone.screenshot({ path: "output/checks/jigsaw-mobile.png", fullPage: true });
await touch.close();

assert.deepEqual(errors, []);
console.log(
  "PASS: drag and snap, leave on board, keyboard pick and nudge, fitting neighbours together and moving them as one, tidy tray, hint, picture guide, reload, full solve, hard jigsaw of another picture, home card, phone layout and touch drag; no browser errors.",
);
await browser.close();
