/**
 * Daily puzzles: every date has one puzzle per game. The puzzle comes from a
 * seed made from the game and the date, so everyone gets the same puzzle on
 * the same (local) date, with no server and no network.
 */

/** A local calendar date as "YYYY-MM-DD". */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function todayKey(now = new Date()): DateKey {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const isDateKey = (value: unknown): value is DateKey =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  dayIndex(value) !== null;

/** Whole days since 1970-01-01 (calendar arithmetic, so no DST surprises). */
export function dayIndex(key: DateKey): number | null {
  const [y, m, d] = key.split("-").map(Number);
  const time = Date.UTC(y, m - 1, d);
  const date = new Date(time);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return null;
  return time / 86_400_000;
}

export function keyFromIndex(index: number): DateKey {
  const date = new Date(index * 86_400_000);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export const addDays = (key: DateKey, days: number) => keyFromIndex(dayIndex(key)! + days);

/** The last few weeks, Monday first, ending with the week that holds today. */
export function recentWeeks(today: DateKey, weeks: number): DateKey[] {
  const weekday = (dayIndex(today)! + 3) % 7; // 1970-01-01 was a Thursday; 0 = Monday
  const end = addDays(today, 6 - weekday);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(end, i - weeks * 7 + 1));
}

const FIRST_DAILY = dayIndex("2026-01-01")!;
/** "Daily #331": counts up from the first daily on 1 January 2026. */
export const dailyNumber = (key: DateKey) => dayIndex(key)! - FIRST_DAILY + 1;

/** 32-bit FNV-1a hash, then mixed so neighbouring dates differ a lot. */
export function dailySeed(gameId: string, key: DateKey): number {
  let hash = 0x811c9dc5;
  for (const char of `${gameId}:${key}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return hash >>> 0;
}

/** "Friday 27 November" */
export function formatDailyDate(key: DateKey) {
  return new Date(dayIndex(key)! * 86_400_000).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/** A game's saved daily puzzle; only today's is ever played. */
export type SavedDaily<G> = { date: DateKey; game: G };

export function parseDaily<G>(
  value: unknown,
  parseGame: (game: unknown) => G | undefined,
): SavedDaily<G> | undefined {
  const daily = value as Partial<SavedDaily<unknown>> | undefined;
  if (!daily || !isDateKey(daily.date)) return undefined;
  const game = parseGame(daily.game);
  return game === undefined ? undefined : { date: daily.date, game };
}

/** Today's saved daily game, if the save holds one. */
export const dailyFor = <G>(daily: SavedDaily<G> | undefined, today: DateKey) =>
  daily?.date === today ? daily.game : undefined;
