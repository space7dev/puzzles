// Browser check for your garden (the flowers grown from daily puzzles):
// the page and its links, the 3D garden and its day labels, new flowers
// remembered once shown, the flat drawing with garden effects off, and the
// preview on the home screen. Needs `npm run dev` running.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
const SEEN = "piece-by-piece-garden-seen";
const browser = await chromium.launch({ headless: true, args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
const errors = [];

const pad = (n) => String(n).padStart(2, "0");
const dateKey = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const ALL = ["slide", "jigsaw", "sudoku", "cages", "garden", "mines", "nonogram", "pipes", "dots", "bridges", "light", "sums", "words"];

/** Saves stats with these daily puzzles solved (by days from today). */
async function seed(page, dailies) {
  const stats = { version: 1, games: {}, days: {}, dailies: {}, recent: [] };
  for (const [offset, ids] of Object.entries(dailies)) {
    stats.dailies[dateKey(+offset)] = ids;
    stats.days[dateKey(+offset)] = ids.length;
  }
  await page.evaluate(
    (value) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("piece-by-piece", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("session");
        request.onsuccess = () => {
          const transaction = request.result.transaction("session", "readwrite");
          transaction.objectStore("session").put(value, "stats");
          transaction.oncomplete = resolve;
          transaction.onerror = () => reject(transaction.error);
        };
        request.onerror = () => reject(request.error);
      }),
    stats,
  );
}

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => message.type() === "error" && errors.push(message.text()));

// A new player: an empty bed, and the way in from the home screen.
await page.goto(`${BASE}/#/`);
await page.locator(".today-streak").waitFor();
assert.equal(await page.getByRole("link", { name: "Your garden" }).first().getAttribute("href"), "#/your-garden");
await page.locator(".today-streak").click();
await page.waitForFunction(() => document.title === "Your garden — Piece by Piece");
assert.ok(page.url().endsWith("#/your-garden"));
await page.locator(".growing-garden.ready canvas").waitFor();
assert.match(await page.locator(".growing-garden").getAttribute("aria-label"), /0 flowers/);
assert.match(await page.locator(".garden-hero").innerText(), /Seed/);
assert.match(await page.locator(".garden-foot").innerText(), /Plant today's first flower/);
// "#/garden" is still Garden Plots.
await page.goto(`${BASE}/#/garden`);
await page.locator(".board-fit .board-frame").waitFor();

// Some dailies: three yesterday, two today. They grow in once, then are remembered.
await seed(page, { "-1": ["sudoku", "words", "pipes"], 0: ["slide", "mines"] });
await page.goto(`${BASE}/#/your-garden`);
await page.reload();
await page.locator(".growing-garden.ready canvas").waitFor();
assert.match(await page.locator(".growing-garden").getAttribute("aria-label"), /5 flowers.*2 of 13 planted today/);
const hero = await page.locator(".garden-hero").innerText();
assert.match(hero, /5\s+Flowers grown/);
assert.match(hero, /2\s+Day streak/);
assert.match(hero, /Seedling/);
const seen = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SEEN);
assert.deepEqual(seen.sort(), [
  `${dateKey(-1)}:pipes`,
  `${dateKey(-1)}:sudoku`,
  `${dateKey(-1)}:words`,
  `${dateKey(0)}:mines`,
  `${dateKey(0)}:slide`,
].sort());

// Pointing at a day names it and what grew there.
const box = await page.locator(".growing-garden").boundingBox();
let tip = "";
for (let y = 0.95; y > 0.3 && !tip.includes("today"); y -= 0.03)
  for (let x = 0.1; x < 0.9 && !tip.includes("today"); x += 0.03) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
    const shown = page.locator(".growing-garden-tip");
    tip = (await shown.count()) ? await shown.innerText() : "";
  }
assert.match(tip, /\(today\): 2 flowers/);
assert.match(tip, /Sliding Picture/);
assert.match(tip, /Mine Finder/);
await page.mouse.move(2, 2);
await page.waitForFunction(() => !document.querySelector(".growing-garden-tip"));

// Garden effects off: the flat drawing, a dot per flower, and no 3D.
await page.getByRole("button", { name: "Garden effects" }).click();
await page.locator(".garden-sketch").waitFor();
assert.equal(await page.locator(".growing-garden canvas").count(), 0);
assert.equal(await page.locator(".garden-sketch circle").count(), 5);
assert.equal(await page.locator(".garden-sketch-plot.today circle").count(), 2);
await page.getByRole("button", { name: "Garden effects" }).click();
await page.locator(".growing-garden.ready canvas").waitFor();

// Home: the preview fits in the "Today" tile and opens the garden; with
// every daily done, the button leads there too.
await seed(page, { "-1": ["sudoku"], 0: ALL });
await page.goto(`${BASE}/#/`);
await page.reload();
await page.locator(".hub-garden .growing-garden.ready canvas").waitFor();
const preview = await page.locator(".hub-garden").boundingBox();
const tile = await page.locator(".hub-hero").boundingBox();
assert.ok(preview.y >= tile.y && preview.y + preview.height <= tile.y + tile.height, "preview inside the tile");
assert.equal(await page.locator(".hub-cta").getAttribute("href"), "#/your-garden");
assert.match(await page.locator(".hub-cta").innerText(), /See your garden/);
await page.locator(".hub-garden").click();
await page.waitForFunction(() => document.title === "Your garden — Piece by Piece");
assert.match(await page.locator(".garden-foot").innerText(), /Every flower planted today/);
await context.close();

// Phones: no preview on the home screen (no room), the garden page fits.
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const small = await phone.newPage();
small.on("pageerror", (error) => errors.push(error.message));
await small.goto(`${BASE}/#/`);
await small.locator(".today-streak").waitFor();
await small.waitForTimeout(500);
assert.equal(await small.locator(".hub-garden canvas").count(), 0);
await small.locator(".today-streak").tap();
await small.locator(".growing-garden.ready canvas").waitFor();
assert.ok(await small.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "garden page fits a phone");
await phone.close();

await browser.close();
assert.deepEqual(errors, [], `browser errors: ${errors.join("\n")}`);
console.log(
  "PASS: garden page and links, flowers per daily, tree and streak, new flowers remembered, day labels, flat drawing with effects off, home preview and button, phone layout; no browser errors.",
);
