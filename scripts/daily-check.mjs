// Browser check for daily puzzles, streaks and stats. Needs `npm run dev` running.
// APP_URL overrides the default http://localhost:5173.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
fs.mkdirSync("output/checks", { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
const page = await context.newPage();
const errors = [];
const watch = (p) => {
  p.on("pageerror", (error) => errors.push(error.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
};
watch(page);
const state = (p = page) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
const loaded = (name, p = page) =>
  p.waitForFunction((id) => {
    try {
      const s = JSON.parse(window.render_game_to_text());
      return id ? s.game === id && !s.preparing : Array.isArray(s.tiles);
    } catch {
      return false;
    }
  }, name);

// Same seed as src/lib/daily.ts, so the check knows today's puzzles.
const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
function dailySeed(gameId) {
  let hash = 0x811c9dc5;
  for (const char of `${gameId}:${today}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return hash >>> 0;
}
/** Waits until the game on screen is `id` with a seed matching `test`. */
const seedIs = (id, test, p = page) =>
  p.waitForFunction(
    ([game, source]) => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return (!game || s.game === game) && !s.preparing && new Function("seed", `return ${source}`)(s.seed);
      } catch {
        return false;
      }
    },
    [id, test],
  );
const rotateMask = (m, t) => ((m << t) | (m >> (4 - t))) & 15;
const aligned = (s, i) => rotateMask(s.pipes[i], s.rotations[i]) === s.pipes[i];
async function solvePipes(p = page) {
  const { size } = await state(p);
  for (let i = 0; i < size * size; i++)
    for (let k = 0; k < 4; k++) {
      const s = await state(p);
      if (s.status !== "playing" || aligned(s, i)) break;
      await p.locator(".pipes-cell").nth(i).click();
    }
  assert.equal((await state(p)).status, "solved");
}

// Home screen: today's puzzles, nothing done yet.
await page.goto(BASE);
await page.locator(".game-card-daily").first().waitFor();
assert.equal(await page.locator(".game-card-daily").count(), 13);
assert.match(await page.locator(".today").innerText(), /0 of 13 daily puzzles done/);
assert.match(await page.locator(".today-streak").innerText(), /0\s*day streak/);

// Today's Pipe Connect: a fixed medium puzzle from the date.
await page.locator(".game-card", { hasText: "Pipe Connect" }).locator(".game-card-daily").click();
assert.ok(page.url().endsWith("#/pipes/daily"));
await loaded("pipes");
assert.equal(await page.title(), "Daily Pipe Connect — Piece by Piece");
let s = await state();
assert.equal(s.seed, dailySeed("pipes"));
assert.equal(s.size, 7);
const dailyRotations = s.rotations;
await page.locator(".daily-panel").getByText(/Daily #\d+/).waitFor();
assert.equal(await page.getByRole("button", { name: /New network/ }).count(), 0);
assert.equal(await page.getByRole("combobox", { name: "Difficulty" }).count(), 0);
assert.equal(await page.locator('.play-mode a[aria-current="page"]').innerText(), "Today's puzzle");

// Progress in the daily puzzle and in free play are kept apart.
await page.locator(".pipes-cell").nth(0).click();
const turned = (await state()).rotations;
await page.waitForTimeout(300);
await page.getByRole("link", { name: "Free play" }).click();
await seedIs("pipes", `seed !== ${dailySeed("pipes")}`);
const freeSeed = (await state()).seed;
await page.getByRole("link", { name: "Today's puzzle" }).click();
await seedIs("pipes", `seed === ${dailySeed("pipes")}`);
assert.deepEqual((await state()).rotations, turned, "daily progress survives switching");
await page.reload();
await loaded("pipes");
assert.deepEqual((await state()).rotations, turned, "and a reload");

// Everyone gets the same puzzle: a fresh browser profile sees the same board.
const other = await browser.newContext();
const otherPage = await other.newPage();
watch(otherPage);
await otherPage.goto(`${BASE}/#/pipes/daily`);
await loaded("pipes", otherPage);
assert.deepEqual((await state(otherPage)).rotations, dailyRotations);
await otherPage.goto(`${BASE}/#/slide/daily`);
await loaded(null, otherPage);
await otherPage.getByRole("button", { name: "Start today's puzzle" }).click();
const otherTiles = (await state(otherPage)).tiles;
await other.close();

// Solve it: counted once, and the panel says so.
await solvePipes();
await page.getByText("Done for today").waitFor();
await page.getByText("See you tomorrow!").waitFor();
assert.equal(await page.locator(".completion-actions").count(), 0);
await page.screenshot({ path: "output/checks/daily-pipes.png", fullPage: true });
await page.waitForTimeout(300);
await page.reload();
await loaded("pipes");
assert.equal((await state()).status, "solved");

// Today's Mine Finder starts with the middle open, the same for everyone.
await page.goto(`${BASE}/#/mines/daily`);
await seedIs("mines", `seed === ${dailySeed("mines")}`);
s = await state();
assert.equal(s.status, "playing");
assert.equal(s.revealed[6 * 12 + 6], true);
for (let i = 0; i < s.size * s.size; i++) {
  const n = await state();
  if (n.status !== "playing") break;
  if (!n.mines[i] && !n.revealed[i]) await page.locator(".mines-cell").nth(i).click();
}
assert.equal((await state()).status, "won");
await page.getByText("Done for today").waitFor();

// Today's sliding picture uses the dated shuffle.
await page.goto(`${BASE}/#/slide/daily`);
await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).tiles?.length === 16);
assert.equal((await state()).status, "ready");
await page.getByRole("button", { name: "Start today's puzzle" }).click();
s = await state();
assert.equal(s.seed, dailySeed("slide"));
assert.deepEqual(s.tiles, otherTiles);
assert.equal(s.size, 4);
assert.equal(await page.getByRole("button", { name: /Next picture/ }).count(), 0);

// Other dailies come from the date too.
for (const [id, size] of [
  ["sudoku", 9],
  ["cages", 5],
  ["garden", 7],
  ["dots", 7],
  ["bridges", 9],
  ["light", 10],
  ["sums", 8],
  ["jigsaw", 6],
  ["nonogram", 10],
  ["words", 11],
]) {
  await page.goto(`${BASE}/#/${id}/daily`);
  await seedIs(id, `seed === ${dailySeed(id)}`);
  s = await state();
  assert.equal(s.size ?? 9, size, `${id} daily size`);
}

// A free-play solve counts too (but not as a daily).
await page.goto(`${BASE}/#/pipes`);
await seedIs("pipes", `seed === ${freeSeed}`);
await solvePipes();
await page.waitForTimeout(300);

// Home: two dailies done, a one-day streak, Sliding Picture in progress.
await page.goto(BASE);
await page.locator(".game-card-daily.solved").first().waitFor();
assert.match(await page.locator(".today").innerText(), /2 of 13 daily puzzles done/);
assert.match(await page.locator(".today-streak").innerText(), /1\s*day streak/);
assert.match(await page.locator(".game-card", { hasText: "Pipe Connect" }).locator(".game-card-daily").getAttribute("aria-label"), /Solved/);
assert.match(await page.locator(".game-card", { hasText: "Sliding Picture" }).locator(".game-card-daily").getAttribute("aria-label"), /In progress/);
await page.screenshot({ path: "output/checks/daily-hub.png", fullPage: true });

// Stats page.
await page.getByRole("link", { name: "Your stats" }).click();
assert.ok(page.url().endsWith("#/stats"));
await page.locator(".stat-tile").first().waitFor();
await page.waitForFunction(() => document.title === "Your stats — Piece by Piece");
const tiles = await page.locator(".stat-tile strong").allInnerTexts();
assert.deepEqual(tiles, ["3", "1", "2", "1"], "solved, streak, dailies, days played");
// One puzzle's table at a time, picked from the list.
const pick = async (name) => {
  await page.locator(".stats-games .dropdown-trigger").click();
  await page.getByRole("option", { name: new RegExp(`^${name}`) }).click();
};
await pick("Pipe Connect");
const pipes = page.locator(".stats-game", { hasText: "Pipe Connect" });
assert.match(await pipes.innerText(), /2 solved · today's daily done/);
assert.match(await pipes.locator("tbody tr", { hasText: "Medium · 7×7" }).innerText(), /Medium · 7×7\s+1/);
assert.match(await pipes.locator("tbody tr", { hasText: "Easy · 5×5" }).innerText(), /Easy · 5×5\s+1/);
await pick("Sudoku");
assert.match(await page.locator(".stats-game", { hasText: "Sudoku" }).innerText(), /Nothing solved yet/);
assert.equal(await page.locator(".calendar-day.is-today.l2").count(), 1);
await page.screenshot({ path: "output/checks/stats.png", fullPage: true });

// Phone layout of the home and stats pages.
const phone = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
watch(phone);
for (const path of ["/", "/#/stats", "/#/words/daily"]) {
  await phone.goto(`${BASE}${path}`);
  await phone.waitForLoadState("networkidle");
  assert.equal(
    await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    `${path} fits a phone`,
  );
}
await phone.locator(".words-cell").first().waitFor();
await phone.screenshot({ path: "output/checks/daily-mobile.png", fullPage: true });
await phone.goto(`${BASE}/`);
await phone.locator(".game-card-daily").first().waitFor();
await phone.screenshot({ path: "output/checks/daily-hub-mobile.png", fullPage: true });
await phone.close();

// Reset needs a second tap.
await page.getByRole("button", { name: "Reset stats" }).click();
assert.equal((await page.locator(".stat-tile strong").allInnerTexts())[0], "3");
await page.getByRole("button", { name: /Tap again/ }).click();
await page.waitForFunction(() => document.querySelector(".stat-tile strong")?.textContent === "0");

assert.deepEqual(errors, []);
console.log(
  "PASS: today's list, dated seeds for every game, same puzzle in a fresh profile, daily and free play kept apart, solves counted once, streak, stats page, reset, phone layout; no browser errors.",
);
await browser.close();
