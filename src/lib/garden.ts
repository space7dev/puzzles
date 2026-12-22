import { dayIndex, recentWeeks, type DateKey } from "./daily";
import type { Stats } from "./stats";
import { GAME_IDS, type GameId } from "../types/game";

/**
 * Your garden: every daily puzzle you solve plants a flower in that day's
 * plot, in the puzzle's colour. The bed shows the last few weeks (a row per
 * week, Monday on the left, this week at the front); the tree behind it
 * grows with every daily puzzle you have ever solved, so nothing is lost
 * when old weeks leave the bed.
 */

export type Plot = {
  date: DateKey;
  /** Week row, 0 = the oldest shown. */
  row: number;
  /** Day of the week, 0 = Monday. */
  column: number;
  /** Daily puzzles solved that day, in the usual game order. */
  flowers: GameId[];
  today: boolean;
  future: boolean;
};

export function gardenPlots(stats: Stats, today: DateKey, weeks: number): Plot[] {
  return recentWeeks(today, weeks).map((date, i) => {
    const done = stats.dailies[date] ?? [];
    return {
      date,
      row: Math.floor(i / 7),
      column: i % 7,
      flowers: GAME_IDS.filter((id) => done.includes(id)),
      today: date === today,
      future: date > today,
    };
  });
}

/** Where each puzzle's flower grows in a plot (the same spot every day), in -0.5..0.5. */
export function flowerSpot(game: GameId): [number, number] {
  const i = GAME_IDS.indexOf(game);
  // A sunflower spiral: evenly spread, no two flowers on top of each other.
  const radius = Math.sqrt((i + 0.5) / GAME_IDS.length) * 0.4;
  const angle = i * 2.399963;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

export const TREE_STAGES = [
  { from: 0, name: "Seed" },
  { from: 1, name: "Seedling" },
  { from: 7, name: "Sapling" },
  { from: 30, name: "Young tree" },
  { from: 100, name: "Blossoming tree" },
  { from: 365, name: "Old tree" },
] as const;

/**
 * The tree, from every daily puzzle ever solved: its stage, and how grown it
 * is (0 for a seed, close to 1 after a year of dailies). Growth slows as it
 * gets bigger, so the first weeks show clearly.
 */
export function treeGrowth(dailiesSolved: number) {
  const n = Math.max(0, dailiesSolved);
  const stage = [...TREE_STAGES].reverse().find((s) => n >= s.from)!;
  return { stage: stage.name, growth: n === 0 ? 0 : 1 - Math.exp(-n / 120) };
}

/** Blossoms on the tree: one for each day with a daily puzzle solved, up to a limit. */
export const blossomCount = (stats: Stats, limit = 40) =>
  Math.min(Object.keys(stats.dailies).length, limit);

// ---------- New flowers ----------

/** Identifies one flower: a game's daily on a date. */
export const flowerKey = (date: DateKey, game: GameId) => `${date}:${game}`;

const SEEN_KEY = "piece-by-piece-garden-seen";

/** Flowers that haven't been shown growing yet (they grow in on the next visit). */
export function newFlowers(plots: Plot[], seen: ReadonlySet<string>): Set<string> {
  const fresh = new Set<string>();
  for (const plot of plots)
    for (const game of plot.flowers) {
      const key = flowerKey(plot.date, game);
      if (!seen.has(key)) fresh.add(key);
    }
  return fresh;
}

export function parseSeen(value: unknown): Set<string> {
  if (!Array.isArray(value)) return new Set();
  return new Set(value.filter((item): item is string => typeof item === "string"));
}

/** What the garden remembers: only flowers still in the bed, so the list stays small. */
export function seenAfter(plots: Plot[]): string[] {
  return plots.flatMap((plot) => plot.flowers.map((game) => flowerKey(plot.date, game)));
}

export function loadSeen(): Set<string> {
  try {
    return parseSeen(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function saveSeen(plots: Plot[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seenAfter(plots)));
  } catch {
    // Private mode or full storage: flowers just grow in again next time.
  }
}

/** "Mon 21 Dec" */
export const plotDate = (date: DateKey) =>
  new Date(dayIndex(date)! * 86_400_000).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
