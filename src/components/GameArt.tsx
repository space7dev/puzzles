import { useMemo } from "react";
import type { CSSProperties } from "react";
import type { GameId } from "../types/game";

/** Each puzzle's colour in the Midnight Garden design. */
export const GAME_HUES: Record<GameId, string> = {
  slide: "#f472b6",
  jigsaw: "#fb923c",
  sudoku: "#38bdf8",
  cages: "#a78bfa",
  sums: "#818cf8",
  garden: "#4ade80",
  light: "#facc15",
  mines: "#f87171",
  nonogram: "#2dd4bf",
  pipes: "#60a5fa",
  dots: "#e879f9",
  bridges: "#22d3ee",
  words: "#a3e635",
};

/** The style that gives an element a puzzle's colour (as --hue). */
export const hueStyle = (id: GameId) => ({ "--hue": GAME_HUES[id] }) as CSSProperties;

// Small drawings of each puzzle, in a 100 × 100 box. They use currentColor for
// lines, --art-fill for soft areas, --art-soft for a second tone and
// --art-accent for highlights, so the stylesheet decides the colours.

const grid = (n: number, x = 10, y = 10, s = 80, w = 2) => {
  let d = "";
  for (let i = 0; i <= n; i++) {
    const p = (s * i) / n;
    d += `M${x + p} ${y}V${y + s}M${x} ${y + p}H${x + s}`;
  }
  return `<path d="${d}" stroke="currentColor" stroke-width="${w}" fill="none" stroke-linecap="square"/>`;
};
const cell = (n: number, r: number, c: number, fill: string, extra = "") => {
  const k = 80 / n;
  return `<rect x="${10 + c * k}" y="${10 + r * k}" width="${k}" height="${k}" fill="${fill}" ${extra}/>`;
};
const text = (x: number, y: number, t: string | number, size = 16, fill = "currentColor", weight = 700) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="middle" dominant-baseline="central" fill="${fill}" font-family="Barlow, Bahnschrift, sans-serif">${t}</text>`;

const drawings: Record<GameId, () => string> = {
  slide: () => {
    let s = "";
    for (let i = 0; i < 8; i++) {
      const r = Math.floor(i / 3);
      const c = i % 3;
      s += `<rect x="${12 + c * 26}" y="${12 + r * 26}" width="24" height="24" rx="4" fill="var(--art-fill)" stroke="currentColor" stroke-width="2"/>`;
    }
    s += `<path d="M14 58 34 36 50 50 62 40 84 60" fill="none" stroke="var(--art-accent)" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<circle cx="72" cy="24" r="6" fill="var(--art-accent)"/>`;
    s += `<path d="M70 82h12m-4-4 4 4-4 4" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    return s;
  },
  jigsaw: () =>
    `<path d="M14 14h30v8a6 6 0 1 0 12 0v-8h30v30h-8a6 6 0 1 0 0 12h8v30H56v-8a6 6 0 1 0-12 0v8H14V56h8a6 6 0 1 0 0-12h-8Z" fill="var(--art-fill)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M50 14v72M14 50h72" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 4"/>` +
    `<path d="M62 62h22v8a5 5 0 1 0 10 0" fill="none" stroke="var(--art-accent)" stroke-width="3" stroke-linecap="round"/>`,
  sudoku: () => {
    let s = cell(9, 4, 4, "var(--art-accent)", 'opacity=".35"');
    s += grid(9, 10, 10, 80, 0.8) + grid(3, 10, 10, 80, 2.6);
    const digits = [[0, 1, 5], [0, 4, 3], [1, 0, 6], [1, 6, 9], [2, 2, 8], [3, 3, 7], [4, 4, 2], [4, 8, 1], [5, 1, 4], [6, 6, 5], [7, 2, 1], [8, 7, 6], [6, 0, 3], [2, 7, 2]];
    for (const [r, c, v] of digits) s += text(14.45 + c * 8.9, 14.9 + r * 8.9, v, 7.5);
    return s;
  },
  cages: () =>
    grid(4, 10, 10, 80, 0.8) +
    `<path d="M12 12h38v38H31v-19H12Z M52 12h36v18H52Z M52 32h36v56H70V50H52Z M12 52h56v36H12Z" fill="none" stroke="var(--art-accent)" stroke-width="2.6" stroke-dasharray="5 3" stroke-linejoin="round"/>` +
    text(22, 20, "7+", 8.5) + text(62, 20, "2÷", 8.5) + text(62, 40, "12×", 8.5) + text(22, 60, "9+", 8.5) +
    text(40, 40, 3, 13) + text(80, 70, 4, 13) + text(40, 78, 1, 13),
  sums: () => {
    const black = ["0,0", "0,1", "1,0", "0,4", "3,0", "4,3", "4,4"];
    let s = "";
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 5; c++)
        s += cell(5, r, c, black.includes(`${r},${c}`) ? "currentColor" : "var(--art-fill)", 'stroke="currentColor" stroke-width="1.5"');
    s += `<path d="M42 10 58 26M10 42 26 58" stroke="var(--art-bg)" stroke-width="1.2"/>`;
    s += text(52, 18, 17, 6.5, "var(--art-bg)") + text(18, 52, 11, 6.5, "var(--art-bg)");
    s += text(50, 34, 9, 11) + text(66, 34, 8, 11) + text(34, 50, 6, 11) + text(50, 50, 5, 11, "var(--art-accent)");
    return s;
  },
  garden: () => {
    const beds = ["00111", "00111", "33114", "33554", "33554"];
    let s = "";
    beds.forEach((row, r) =>
      [...row].forEach((b, c) => (s += cell(5, r, c, Number(b) % 2 ? "var(--art-soft)" : "var(--art-fill)"))),
    );
    s += grid(5, 10, 10, 80, 1);
    for (const [r, c] of [[0, 1], [2, 4], [4, 2]]) {
      const x = 18 + c * 16;
      const y = 18 + r * 16;
      const petals = [0, 72, 144, 216, 288]
        .map((a) => `<circle r="2.6" cx="${(4.2 * Math.cos((a * Math.PI) / 180)).toFixed(2)}" cy="${(4.2 * Math.sin((a * Math.PI) / 180)).toFixed(2)}" fill="currentColor"/>`)
        .join("");
      s += `<g transform="translate(${x} ${y})">${petals}<circle r="2.6" fill="var(--art-accent)"/></g>`;
    }
    return s;
  },
  light: () => {
    let s = `<defs><radialGradient id="art-glow"><stop offset="0" stop-color="var(--art-accent)" stop-opacity=".75"/><stop offset="1" stop-color="var(--art-accent)" stop-opacity="0"/></radialGradient></defs>`;
    for (let c = 0; c < 5; c++) s += cell(5, 1, c, "var(--art-soft)");
    for (let r = 0; r < 5; r++) if (r !== 1) s += cell(5, r, 2, "var(--art-soft)");
    s += `<circle cx="50" cy="34" r="22" fill="url(#art-glow)"/>`;
    for (const [r, c, n] of [[0, 0, ""], [3, 1, "2"], [2, 4, "1"], [4, 3, ""]] as const) {
      s += cell(5, r, c, "currentColor");
      if (n) s += text(18 + c * 16, 18.5 + r * 16, n, 9, "var(--art-bg)");
    }
    s += grid(5, 10, 10, 80, 1);
    s += `<circle cx="50" cy="34" r="5" fill="var(--art-accent)" stroke="currentColor" stroke-width="1.5"/>`;
    return s;
  },
  mines: () => {
    const open: Record<string, string> = { "0,0": "1", "0,1": "1", "1,0": "2", "1,1": "3", "2,0": "", "2,1": "2", "3,0": "", "3,1": "1", "0,2": "1" };
    let s = "";
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        const value = open[`${r},${c}`];
        if (value === undefined) s += cell(4, r, c, "var(--art-fill)", 'rx="3"');
        else if (value) s += text(20 + c * 20, 20.5 + r * 20, value, 12);
      }
    s += grid(4, 10, 10, 80, 1.2);
    s += `<path d="M66 36V20l10 5-10 5" fill="var(--art-accent)" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M62 37h9" stroke="currentColor" stroke-width="2"/>`;
    return s;
  },
  nonogram: () => {
    const picture = ["01010", "11111", "11111", "01110", "00100"];
    let s = "";
    picture.forEach((row, r) =>
      [...row].forEach((v, c) => {
        if (v === "1") s += `<rect x="${32 + c * 12}" y="${32 + r * 12}" width="12" height="12" fill="var(--art-accent)"/>`;
      }),
    );
    s += grid(5, 32, 32, 60, 1);
    ["1 1", "5", "5", "3", "1"].forEach((t, i) => (s += text(20, 38 + i * 12, t, 7)));
    ["2", "4", "4", "4", "2"].forEach((t, i) => (s += text(38 + i * 12, 22, t, 7)));
    return s;
  },
  pipes: () => {
    const path = "M23 50H50V23M50 50V77H77M50 50H77V23";
    return (
      grid(3, 10, 10, 80, 1) +
      `<path d="${path}" fill="none" stroke="var(--art-fill)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${path}" fill="none" stroke="var(--art-accent)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="50" cy="50" r="8" fill="currentColor"/><circle cx="23" cy="50" r="5" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="77" cy="77" r="5" fill="none" stroke="currentColor" stroke-width="2.5"/>`
    );
  },
  dots: () => {
    const p = (i: number) => 20 + i * 20;
    let s = grid(4, 10, 10, 80, 0.8);
    s += `<path d="M${p(0)} ${p(0)}H${p(2)}V${p(1)}" fill="none" stroke="var(--art-accent)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<path d="M${p(0)} ${p(1)}V${p(3)}H${p(2)}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<path d="M${p(3)} ${p(0)}V${p(3)}" fill="none" stroke="var(--art-soft)" stroke-width="7" stroke-linecap="round"/>`;
    for (const [x, y, colour] of [[0, 0, "var(--art-accent)"], [1, 2, "var(--art-accent)"], [0, 1, "currentColor"], [2, 3, "currentColor"], [3, 0, "var(--art-soft)"], [3, 3, "var(--art-soft)"]] as const)
      s += `<circle cx="${p(x)}" cy="${p(y)}" r="7.5" fill="${colour}" stroke="currentColor" stroke-width="1.5"/>`;
    return s;
  },
  bridges: () => {
    let s = `<path d="M28 20H70M28 24H70M20 30V70M63 78H78M55 58V70" stroke="currentColor" stroke-width="2.4"/><path d="M28 76H47M28 80H47" stroke="var(--art-accent)" stroke-width="2.4"/>`;
    for (const [x, y, n] of [[20, 22, 3], [78, 22, 2], [20, 78, 2], [55, 78, 4], [55, 50, 1], [86, 78, 1]])
      s += `<circle cx="${x}" cy="${y}" r="8.5" fill="var(--art-fill)" stroke="currentColor" stroke-width="2.2"/>` + text(x, y + 0.5, n, 9.5);
    return s;
  },
  words: () => {
    let s = `<rect x="11" y="27" width="78" height="15" rx="7.5" fill="var(--art-accent)" fill-opacity=".3" stroke="var(--art-accent)" stroke-width="2"/>`;
    s += `<rect x="12" y="13" width="15" height="78" rx="7.5" fill="none" stroke="currentColor" stroke-width="2"/>`;
    ["PUZLE", "IAMOT", "ECALM", "CRDEN", "EWSTR"].forEach((row, r) =>
      [...row].forEach((ch, c) => (s += text(19.5 + c * 15.3, 20 + r * 15, ch, 9.5, "currentColor", 600))),
    );
    return s;
  },
};

/** A small drawing of a puzzle, coloured by the stylesheet. Decorative. */
export function GameArt({ id }: { id: GameId }) {
  // The drawings are fixed strings built here, never player input.
  const markup = useMemo(() => drawings[id](), [id]);
  return (
    <svg
      className="game-art"
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

/** Drawing for the stats tile. */
export function StatsArt() {
  return (
    <svg className="game-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path d="M18 82V58M38 82V40M58 82V50M78 82V24" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
      <path d="M14 32 36 22 56 30 82 12" fill="none" stroke="var(--art-accent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Drawing for the guides tile. */
export function GuideArt() {
  return (
    <svg className="game-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path
        d="M18 22h28a8 8 0 0 1 8 8v52a6 6 0 0 0-6-6H18ZM82 22H62a8 8 0 0 0-8 8v52a6 6 0 0 1 6-6h22Z"
        fill="var(--art-fill)"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M26 36h18M26 46h18M64 36h10M64 46h10" stroke="var(--art-accent)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
