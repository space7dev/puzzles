// Browser check for installing and offline play. Runs against the production
// build: `npm run build`, then `npm run preview` (http://127.0.0.1:4173).
// PREVIEW_URL overrides the default.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
const errors = [];
const watch = (p) => {
  p.on("pageerror", (error) => errors.push(error.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
};
const page = await context.newPage();
watch(page);

// First visit, online: the service worker installs and caches everything.
await page.goto(`${BASE}/`);
await page.locator(".game-card").first().waitFor();
await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 30000 });
const precache = JSON.parse((await (await fetch(`${BASE}/sw.js`)).text()).match(/const PRECACHE = (\[.*\]);/)[1]);
const cached = await page.evaluate(async () => {
  const names = await caches.keys();
  const app = await caches.open(names.find((n) => n.startsWith("piece-by-piece-") && !n.endsWith("fonts")));
  const fonts = await caches.open("piece-by-piece-fonts");
  return {
    app: (await app.keys()).map((r) => new URL(r.url).pathname.slice(1)),
    fonts: (await fonts.keys()).length,
  };
});
assert.deepEqual([...cached.app].sort(), [...precache].sort(), "every app file is cached");
assert.ok(precache.some((f) => f.startsWith("assets/WordsGame")), "games load lazily but are cached up front");
assert.ok(precache.includes("images/forest.jpg"));
const fontsCached = cached.fonts > 1;

// The browser sees an installable app with a valid manifest.
const cdp = await context.newCDPSession(page);
const manifest = await cdp.send("Page.getAppManifest");
assert.deepEqual(manifest.errors, [], "manifest has no errors");
const installability = await cdp.send("Page.getInstallabilityErrors");
assert.deepEqual(installability.installabilityErrors, [], "the app is installable");
const parsed = JSON.parse(manifest.data);
assert.equal(parsed.short_name, "Piece by Piece");
for (const icon of parsed.icons) assert.equal((await fetch(`${BASE}${icon.src}`)).status, 200, icon.src);

// The Install button appears when the browser offers installing (headless
// Chrome never does, so the offer is simulated) and opens the prompt.
assert.equal(await page.locator(".install-button").count(), 0);
await page.evaluate(() => {
  const offer = new Event("beforeinstallprompt", { cancelable: true });
  offer.prompt = async () => {
    window.__prompted = true;
  };
  offer.userChoice = Promise.resolve({ outcome: "accepted" });
  window.dispatchEvent(offer);
});
await page.locator(".install-button").click({ timeout: 5000 });
await page.locator(".install-button").waitFor({ state: "detached" });
assert.equal(await page.evaluate(() => window.__prompted), true, "Install opens the browser's prompt");

// Offline: reload and play every game, the stats page and a daily puzzle.
await context.setOffline(true);
await page.reload();
await page.locator(".game-card").first().waitFor();
assert.equal(await page.locator(".game-card").count(), 13);
assert.equal(await page.locator(".game-card-daily").count(), 13);
const screens = [
  ["#/slide", ".puzzle-board, .board-frame", 1],
  ["#/jigsaw", ".jigsaw-piece", 16],
  ["#/sudoku", ".sudoku-cell", 81],
  ["#/cages", ".cages-cell", 16],
  ["#/garden", ".garden-cell", 36],
  ["#/mines", ".mines-cell", 81],
  ["#/nonogram", ".nonogram-cell", 25],
  ["#/pipes", ".pipes-cell", 25],
  ["#/dots", ".dots-cell", 25],
  ["#/bridges", ".bridges-hit", 8],
  ["#/light", ".light-cell", 20],
  ["#/sums", ".sums-cell", 10],
  ["#/words", ".words-cell", 64],
  ["#/words/daily", ".words-cell", 121],
  ["#/stats", ".stat-tile", 4],
];
for (const [hash, selector, count] of screens) {
  await page.goto(`${BASE}/${hash}`);
  await page.locator(selector).first().waitFor({ timeout: 10000 });
  assert.ok((await page.locator(selector).count()) >= count, `${hash} works offline`);
}
// Sample pictures come from the cache.
await page.goto(`${BASE}/#/slide`);
const picture = page.locator(".image-option img").first();
await picture.waitFor();
await page.waitForFunction((img) => img.complete && img.naturalWidth > 0, await picture.elementHandle());

// Playing offline saves as usual.
await page.goto(`${BASE}/#/pipes`);
await page.locator(".pipes-cell").first().click();
await page.waitForTimeout(300);
const turns = await page.locator(".stat", { hasText: "TURNS" }).locator("strong").innerText();
await page.reload();
await page.locator(".pipes-cell").first().waitFor();
assert.equal(await page.locator(".stat", { hasText: "TURNS" }).locator("strong").innerText(), turns);

// Player guides open offline too.
await page.goto(`${BASE}/#/garden`);
await page.getByRole("button", { name: "Guide", exact: true }).click();
await page.waitForFunction(() => document.querySelector('[role="dialog"] h1')?.textContent === "Garden Plots");
await page.keyboard.press("Escape");

// Opening the app later, still offline, in a new tab.
const later = await context.newPage();
watch(later);
await later.goto(`${BASE}/#/stats`);
await later.locator(".stat-tile").first().waitFor();
await later.close();

// Fonts: offline pages still use the web fonts when they could be cached.
const fontFamily = await page.evaluate(async () => {
  await document.fonts.ready;
  return document.fonts.check('16px "DM Sans"');
});
if (fontsCached) assert.ok(fontFamily, "web fonts load offline");
await context.setOffline(false);

assert.deepEqual(errors, []);
console.log(
  `PASS: all ${precache.length} app files cached, manifest valid, installable, every game + daily + stats + guides offline, sample pictures offline, saves offline, new tab offline${fontsCached ? ", web fonts offline" : " (web fonts not reachable; system fonts used)"}; no browser errors.`,
);
await browser.close();
