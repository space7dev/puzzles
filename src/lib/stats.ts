import { addDays, dayIndex, isDateKey, type DateKey } from "./daily";
import type { GameId } from "../types/game";

/** One finished puzzle, as a game reports it. */
export type Solve = {
  game: GameId;
  /** Identifies the puzzle, so the same solve is never counted twice. */
  id: string;
  /** Stats are kept per variant: a difficulty, a size, or both. */
  variant: string;
  label: string;
  /** Sort order of the variant within its game. */
  rank: number;
  /** Seconds. */
  time: number;
  /** Hints or undone mistakes were used; such solves don't set best times. */
  assisted: boolean;
  /** The daily puzzle's date, or null for free play. */
  daily: DateKey | null;
};

export type VariantStats = {
  label: string;
  rank: number;
  solved: number;
  totalTime: number;
  /** Fastest solve without help, in seconds. */
  best: number | null;
};

export type Stats = {
  version: 1;
  games: Partial<Record<GameId, Record<string, VariantStats>>>;
  /** Puzzles solved on each date. */
  days: Record<DateKey, number>;
  /** Games whose daily puzzle was solved, by the puzzle's date. */
  dailies: Record<DateKey, GameId[]>;
  /** Ids of the latest solves, newest last. */
  recent: string[];
};

const RECENT = 100;
export const STATS_KEY = "stats";

export const emptyStats = (): Stats => ({
  version: 1,
  games: {},
  days: {},
  dailies: {},
  recent: [],
});

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function parseVariant(value: unknown): VariantStats | undefined {
  if (!isRecord(value)) return undefined;
  const { label, rank, solved, totalTime, best } = value;
  if (
    typeof label !== "string" ||
    typeof rank !== "number" ||
    !Number.isFinite(rank) ||
    !isCount(solved) ||
    !isCount(totalTime) ||
    !(best === null || isCount(best))
  )
    return undefined;
  return { label, rank, solved, totalTime, best };
}

/**
 * Reads saved stats, keeping every part that is valid. `gameIds` limits
 * games to known ones, so a removed game's stats don't linger.
 */
export function parseStats(value: unknown, gameIds: readonly GameId[]): Stats {
  const stats = emptyStats();
  if (!isRecord(value) || value.version !== 1) return stats;
  if (isRecord(value.games))
    for (const id of gameIds) {
      const variants = value.games[id];
      if (!isRecord(variants)) continue;
      const parsed: Record<string, VariantStats> = {};
      for (const [key, variant] of Object.entries(variants)) {
        const valid = parseVariant(variant);
        if (valid) parsed[key] = valid;
      }
      if (Object.keys(parsed).length) stats.games[id] = parsed;
    }
  if (isRecord(value.days))
    for (const [date, count] of Object.entries(value.days))
      if (isDateKey(date) && isCount(count) && count > 0) stats.days[date] = count;
  if (isRecord(value.dailies))
    for (const [date, ids] of Object.entries(value.dailies)) {
      if (!isDateKey(date) || !Array.isArray(ids)) continue;
      const known = gameIds.filter((id) => ids.includes(id));
      if (known.length) stats.dailies[date] = known;
    }
  if (Array.isArray(value.recent))
    stats.recent = value.recent.filter((id) => typeof id === "string").slice(-RECENT);
  return stats;
}

/** Adds a solve made on `today`. Returns `stats` unchanged if already counted. */
export function addSolve(stats: Stats, solve: Solve, today: DateKey): Stats {
  if (stats.recent.includes(solve.id)) return stats;
  const variants = stats.games[solve.game] ?? {};
  const before = variants[solve.variant];
  const time = Math.max(0, Math.round(solve.time));
  const best =
    solve.assisted || (before?.best != null && before.best <= time)
      ? (before?.best ?? null)
      : time;
  const dailies = { ...stats.dailies };
  if (solve.daily) {
    const done = dailies[solve.daily] ?? [];
    if (!done.includes(solve.game)) dailies[solve.daily] = [...done, solve.game];
  }
  return {
    version: 1,
    games: {
      ...stats.games,
      [solve.game]: {
        ...variants,
        [solve.variant]: {
          label: solve.label,
          rank: solve.rank,
          solved: (before?.solved ?? 0) + 1,
          totalTime: (before?.totalTime ?? 0) + time,
          best,
        },
      },
    },
    days: { ...stats.days, [today]: (stats.days[today] ?? 0) + 1 },
    dailies,
    recent: [...stats.recent, solve.id].slice(-RECENT),
  };
}

export type Streak = { current: number; best: number };

/**
 * Days in a row with something done. Today not being done yet doesn't break
 * the current streak: it counts back from yesterday until the day is over.
 */
export function streak(dates: Iterable<DateKey>, today: DateKey): Streak {
  const days = new Set([...dates].map(dayIndex).filter((d): d is number => d !== null));
  let best = 0;
  for (const day of days) {
    if (days.has(day - 1)) continue; // not the start of a run
    let length = 1;
    while (days.has(day + length)) length++;
    best = Math.max(best, length);
  }
  let cursor = days.has(dayIndex(today)!) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(dayIndex(cursor)!)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

export const dailyStreak = (stats: Stats, today: DateKey) =>
  streak(Object.keys(stats.dailies), today);

export function totals(stats: Stats) {
  let solved = 0;
  let dailies = 0;
  for (const variants of Object.values(stats.games))
    for (const variant of Object.values(variants ?? {})) solved += variant.solved;
  for (const ids of Object.values(stats.dailies)) dailies += ids.length;
  return { solved, dailies, daysPlayed: Object.keys(stats.days).length };
}

/** A game's variants in display order. */
export const variantsOf = (stats: Stats, game: GameId) =>
  Object.entries(stats.games[game] ?? {})
    .map(([key, variant]) => ({ key, ...variant }))
    .sort((a, b) => a.rank - b.rank);

const difficultyRank = { easy: 0, medium: 1, hard: 2 } as const;
const difficultyLabel = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;
/** The usual variant: one per difficulty, optionally with its size. */
export const difficultyVariant = (
  difficulty: keyof typeof difficultyRank,
  size?: number,
) => ({
  variant: difficulty,
  label: size ? `${difficultyLabel[difficulty]} · ${size}×${size}` : difficultyLabel[difficulty],
  rank: difficultyRank[difficulty],
});
