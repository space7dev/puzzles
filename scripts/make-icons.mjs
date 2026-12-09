// Draws the app icons (favicon, install icons, Apple touch icon) from the
// same puzzle glyph the header uses. Run with `node scripts/make-icons.mjs`;
// the output in public/icons/ is committed, so this only needs re-running
// when the design changes.
import { chromium } from "playwright";
import fs from "node:fs";

// lucide "Puzzle" (ISC licence), the header's brand icon.
const PUZZLE =
  "M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z";
// Midnight Garden: the header's brand tile, an indigo-to-pink gradient.
const FROM = "#8b9cff";
const TO = "#e879b9";
const INK = "#0b0f1a";

/** The icon on a 512 square. `glyph` is the puzzle's width; `radius` rounds the corners. */
const svg = ({ glyph, radius }) => {
  const scale = glyph / 24;
  const offset = (512 - glyph) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${FROM}"/><stop offset="1" stop-color="${TO}"/></linearGradient></defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <path d="${PUZZLE}"/>
  </g>
</svg>
`;
};

const icons = [
  // Rounded, for browsers and desktop installs.
  { name: "icon", design: { glyph: 320, radius: 112 }, sizes: [192, 512] },
  // Full-bleed, glyph inside the central safe zone, for Android's shape masks.
  { name: "maskable", design: { glyph: 250, radius: 0 }, sizes: [512] },
  // iOS rounds the corners itself and needs an opaque square.
  { name: "apple-touch-icon", design: { glyph: 300, radius: 0 }, sizes: [180] },
];

fs.mkdirSync("public/icons", { recursive: true });
fs.writeFileSync("public/icons/icon.svg", svg(icons[0].design));
const browser = await chromium.launch();
const page = await browser.newPage();
for (const { name, design, sizes } of icons)
  for (const size of sizes) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg(design)}`,
    );
    const file = name === "apple-touch-icon" ? `public/icons/${name}.png` : `public/icons/${name}-${size}.png`;
    await page.screenshot({ path: file, omitBackground: true });
    console.log("wrote", file);
  }
await browser.close();
