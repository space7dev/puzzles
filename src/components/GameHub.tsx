import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, CalendarDays, Check, Sprout } from "lucide-react";
import { gameHref, games } from "../games/registry";
import { loadRecord } from "../lib/storage";
import { loadStats } from "../lib/statsStore";
import { dailyStreak, type Stats } from "../lib/stats";
import { dailyNumber, formatDailyDate, todayKey, type DateKey } from "../lib/daily";
import type { GameId, GameProgress } from "../types/game";

type Progress = Partial<Record<GameId, { free: GameProgress; daily: GameProgress }>>;

/** Today's daily puzzle is in progress if the save holds an unfinished one. */
function dailyProgress(saved: unknown, today: DateKey): GameProgress {
  const daily = (saved as { daily?: { date?: unknown; game?: { status?: unknown } } } | undefined)
    ?.daily;
  return daily?.date === today && ["playing", "lost"].includes(daily.game?.status as string)
    ? "playing"
    : undefined;
}

async function loadProgress(today: DateKey): Promise<Progress> {
  const entries = await Promise.all(
    games.map(async (game) => {
      for (const key of game.saveKeys) {
        const saved = await loadRecord(key);
        if (saved !== undefined)
          return [game.id, { free: game.progress(saved), daily: dailyProgress(saved, today) }];
      }
      return [game.id, { free: undefined, daily: undefined }];
    }),
  );
  return Object.fromEntries(entries);
}

const progressLabel = { playing: "In progress", solved: "Solved" } as const;

/** Home screen: today's summary, then one card per game, each with its daily puzzle. */
export function GameHub() {
  const [today] = useState(todayKey);
  const [progress, setProgress] = useState<Progress>({});
  const [stats, setStats] = useState<Stats>();
  useEffect(() => {
    let mounted = true;
    // Badges and streaks are optional; the home screen works without them.
    loadProgress(today)
      .then((value) => mounted && setProgress(value))
      .catch(() => {});
    loadStats()
      .then((value) => mounted && setStats(value))
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [today]);

  const doneToday = stats?.dailies[today] ?? [];
  const current = stats ? dailyStreak(stats, today).current : 0;

  return (
    <div className="hub">
      <div className="intro">
        <div className="eyebrow">
          <span /> A LITTLE FOCUS. A LOT OF JOY.
        </div>
        <h1>
          Bring it all <em>together.</em>
        </h1>
        <p>A small collection of calm puzzles. Pick one and take your time.</p>
      </div>
      <section className="today" aria-labelledby="today-heading">
        <span className="today-mark" aria-hidden="true">
          <CalendarDays size={18} />
        </span>
        <div className="today-text">
          <h2 id="today-heading">
            {formatDailyDate(today)}
            <span className="today-number"> · Daily #{dailyNumber(today)}</span>
          </h2>
          <p>
            {doneToday.length === games.length
              ? "Every daily puzzle done. Lovely work."
              : `${doneToday.length} of ${games.length} daily puzzles done`}
            <span className="today-extra">
              {doneToday.length === games.length ? "" : ". Same puzzles for everyone today."}
            </span>
          </p>
        </div>
        <span className="today-streak" title="Days in a row with a daily puzzle solved">
          <Sprout size={16} />
          <strong>{current}</strong>
          <span className="nav-long">day streak</span>
        </span>
        <a className="daily-link" href="#/stats" aria-label="Your stats">
          <BarChart3 size={15} /> <span className="nav-long">Your stats</span>
          <span className="nav-short">Stats</span>
        </a>
      </section>
      <section className="game-grid" aria-label="Puzzles">
        {games.map((game) => {
          const status = progress[game.id]?.free;
          const done = doneToday.includes(game.id);
          const daily = done ? "solved" : progress[game.id]?.daily;
          const Icon = game.icon;
          return (
            <article key={game.id} className="game-card">
              <span className="game-card-top">
                <span className="game-card-icon">
                  <Icon size={22} />
                </span>
                {status && (
                  <span className={`game-card-status ${status}`}>{progressLabel[status]}</span>
                )}
              </span>
              <span className="eyebrow">{game.category.toUpperCase()}</span>
              {/* The name's link covers the whole card; the daily link sits on top. */}
              <a className="game-card-link" href={gameHref(game.id)}>
                <strong>{game.name}</strong>
              </a>
              <span className="game-card-tagline">{game.tagline}</span>
              <span className="game-card-footer">
                <a
                  className={`game-card-daily ${daily ?? ""}`}
                  href={gameHref(game.id, true)}
                  aria-label={`Today's ${game.name}${daily ? `: ${progressLabel[daily]}` : ""}`}
                  title={`Today's puzzle${daily ? `: ${progressLabel[daily]}` : ""}`}
                >
                  {done ? <Check size={14} /> : <CalendarDays size={14} />}
                  Today
                </a>
                <span className="game-card-cta" aria-hidden="true">
                  {status === "playing" ? "Continue" : "Play"}
                  <ArrowRight size={15} />
                </span>
              </span>
            </article>
          );
        })}
      </section>
    </div>
  );
}
