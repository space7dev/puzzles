import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, Check, Sprout } from "lucide-react";
import { gameHref, games } from "../games/registry";
import { loadRecord } from "../lib/storage";
import { loadStats } from "../lib/statsStore";
import { dailyStreak, type Stats } from "../lib/stats";
import { dailyNumber, formatDailyDate, todayKey, type DateKey } from "../lib/daily";
import { GameArt, GuideArt, StatsArt, hueStyle } from "./GameArt";
import { GrowingGarden } from "./GrowingGarden";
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

/** Today's progress as a ring. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const length = 2 * Math.PI * 44;
  return (
    <span className="hub-ring" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <defs>
          <linearGradient id="hub-ring-gradient" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="var(--theme-go-1)" />
            <stop offset="1" stopColor="var(--theme-brand)" />
          </linearGradient>
        </defs>
        <circle className="hub-ring-track" cx="50" cy="50" r="44" />
        {done > 0 && (
          <circle
            className="hub-ring-value"
            cx="50"
            cy="50"
            r="44"
            stroke="url(#hub-ring-gradient)"
            strokeDasharray={`${(length * done) / total} ${length}`}
          />
        )}
      </svg>
      <span className="hub-ring-label">
        <strong>{done}</strong>
        <small>of {total}</small>
      </span>
    </span>
  );
}

/**
 * Home screen: a "Today" tile with the day's progress, then a tile for each
 * puzzle (with its daily puzzle), your stats and the guides. It fits one screen.
 */
export function GameHub({ onGuide }: { onGuide: () => void }) {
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
  const streak = stats ? dailyStreak(stats, today) : { current: 0, best: 0 };
  const solvedEver = Object.values(stats?.games ?? {})
    .flatMap((variants) => Object.values(variants ?? {}))
    .reduce((sum, variant) => sum + variant.solved, 0);
  const allDone = doneToday.length === games.length;
  const dailyState = (id: GameId) => (doneToday.includes(id) ? "solved" : progress[id]?.daily);
  // Carry on with a daily puzzle already started, otherwise the next one not done.
  const next =
    games.find((game) => dailyState(game.id) === "playing") ??
    games.find((game) => !doneToday.includes(game.id));

  return (
    <div className="hub">
      <section className="today hub-hero" aria-labelledby="today-heading">
        <p className="hub-kicker">
          {formatDailyDate(today)} · Daily #{dailyNumber(today)}
        </p>
        <h1 id="today-heading">
          Bring it all <em>together.</em>
        </h1>
        <p className="hub-lede">
          Thirteen calm puzzles and a fresh set every day, the same for everyone. Pick one and take
          your time.
        </p>
        {next && (
          // A preview of the puzzle the button below opens.
          <div className="hub-next game-card-art" style={hueStyle(next.id)} aria-hidden="true">
            <GameArt id={next.id} />
            <span>
              <small>{dailyState(next.id) === "playing" ? "Carry on with" : "Up next"}</small>
              <strong>{next.name}</strong>
              <span>{next.tagline}</span>
            </span>
          </div>
        )}
        {stats && (
          // A small view of your garden, where the tile has room for it.
          <a className="hub-garden" href="#/your-garden" aria-label="Your garden" title="Your garden">
            <GrowingGarden stats={stats} today={today} weeks={2} compact />
            <span className="hub-garden-label" aria-hidden="true">
              <Sprout size={13} /> Your garden
            </span>
          </a>
        )}
        <div className="hub-progress">
          <ProgressRing done={doneToday.length} total={games.length} />
          <div className="hub-progress-text">
            <p className="hub-count">
              {allDone ? (
                "Every daily puzzle done. Lovely work."
              ) : (
                <>
                  <strong>
                    {doneToday.length} of {games.length}
                  </strong>{" "}
                  daily puzzles done
                </>
              )}
            </p>
            <ol className="hub-pips" aria-hidden="true">
              {games.map((game) => (
                <li key={game.id} className={dailyState(game.id) ?? ""} style={hueStyle(game.id)} />
              ))}
            </ol>
            <a
              className="today-streak"
              href="#/your-garden"
              title="Days in a row with a daily puzzle solved. See your garden."
            >
              <Sprout size={15} />
              <strong>{streak.current}</strong>
              <span>day streak</span>
            </a>
          </div>
        </div>
        {next ? (
          <a className="hub-cta" href={gameHref(next.id, true)}>
            {doneToday.length || dailyState(next.id) ? "Continue today's set" : "Start today's set"}
            <ArrowRight size={16} />
          </a>
        ) : (
          <a className="hub-cta" href="#/your-garden">
            See your garden <ArrowRight size={16} />
          </a>
        )}
      </section>
      <section className="game-grid" aria-label="Puzzles">
        {games.map((game) => {
          const status = progress[game.id]?.free;
          const daily = dailyState(game.id);
          return (
            <article key={game.id} className="game-card" style={hueStyle(game.id)}>
              <span className="game-card-art">
                <GameArt id={game.id} />
              </span>
              {status && (
                <span className={`game-card-status ${status}`}>{progressLabel[status]}</span>
              )}
              <span className="game-card-body">
                {/* The name's link covers the whole card; the daily link sits on top. */}
                <a
                  className="game-card-link"
                  href={gameHref(game.id)}
                  aria-describedby={`tagline-${game.id}`}
                  title={game.tagline}
                >
                  <strong>{game.name}</strong>
                </a>
                <span id={`tagline-${game.id}`} className="visually-hidden">
                  {game.tagline}
                </span>
                <span className="game-card-meta">
                  <span className="game-card-category">{game.category}</span>
                  <a
                    className={`game-card-daily ${daily ?? ""}`}
                    href={gameHref(game.id, true)}
                    aria-label={`Today's ${game.name}${daily ? `: ${progressLabel[daily]}` : ""}`}
                    title={`Today's puzzle${daily ? `: ${progressLabel[daily]}` : ""}`}
                  >
                    {daily === "solved" ? <Check size={13} /> : <CalendarDays size={13} />}
                    Today
                  </a>
                </span>
              </span>
            </article>
          );
        })}
        <a className="hub-tile hub-stats" href="#/stats" aria-label="Your stats">
          <span className="game-card-art">
            <StatsArt />
          </span>
          <span className="game-card-body">
            <strong>Your stats</strong>
            <span className="game-card-meta">
              <span className="game-card-category">
                {solvedEver} solved · best streak {streak.best}
              </span>
            </span>
          </span>
        </a>
        <button type="button" className="hub-tile hub-guides" onClick={onGuide}>
          <span className="game-card-art">
            <GuideArt />
          </span>
          <span className="game-card-body">
            <strong>Guides</strong>
            <span className="game-card-meta">
              <span className="game-card-category">Rules and tips</span>
            </span>
          </span>
        </button>
      </section>
    </div>
  );
}
