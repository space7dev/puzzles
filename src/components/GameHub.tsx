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

/** Home screen: today's daily puzzles, then one card per game. */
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
    <>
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
        <div className="today-head">
          <div>
            <div className="eyebrow">
              <CalendarDays size={13} /> TODAY · DAILY #{dailyNumber(today)}
            </div>
            <h2 id="today-heading">{formatDailyDate(today)}</h2>
            <p>
              {doneToday.length === games.length
                ? "Every daily puzzle done. Lovely work."
                : `${doneToday.length} of ${games.length} daily puzzles done. Same puzzles for everyone today.`}
            </p>
          </div>
          <div className="today-side">
            <span className="today-streak" title="Days in a row with a daily puzzle solved">
              <Sprout size={18} />
              <strong>{current}</strong>
              day streak
            </span>
            <a className="daily-link" href="#/stats">
              <BarChart3 size={15} /> Your stats
            </a>
          </div>
        </div>
        <ul className="today-list">
          {games.map((game) => {
            const Icon = game.icon;
            const done = doneToday.includes(game.id);
            const status = done ? "solved" : progress[game.id]?.daily;
            return (
              <li key={game.id}>
                <a
                  className={`today-item ${status ?? ""}`}
                  href={gameHref(game.id, true)}
                  aria-label={`Daily ${game.name}${status ? `: ${progressLabel[status]}` : ""}`}
                >
                  <span className="today-icon">
                    {done ? <Check size={17} /> : <Icon size={17} />}
                  </span>
                  <span>{game.name}</span>
                  <small>{status ? progressLabel[status] : "Not started"}</small>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="game-grid" aria-label="Puzzles">
        {games.map((game) => {
          const status = progress[game.id]?.free;
          const Icon = game.icon;
          return (
            <a key={game.id} className="game-card" href={gameHref(game.id)}>
              <span className="game-card-top">
                <span className="game-card-icon">
                  <Icon size={24} />
                </span>
                {status && (
                  <span className={`game-card-status ${status}`}>
                    {progressLabel[status]}
                  </span>
                )}
              </span>
              <span className="eyebrow">{game.category.toUpperCase()}</span>
              <strong>{game.name}</strong>
              <span className="game-card-tagline">{game.tagline}</span>
              <span className="game-card-footer">
                <small>{game.details}</small>
                <span className="game-card-cta">
                  {status === "playing" ? "Continue" : "Play"}
                  <ArrowRight size={15} />
                </span>
              </span>
            </a>
          );
        })}
      </section>
    </>
  );
}
