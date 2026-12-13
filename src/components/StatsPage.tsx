import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Check, RotateCcw, Sprout, Trophy } from "lucide-react";
import { gameHref, games } from "../games/registry";
import type { GameId } from "../types/game";
import { Dropdown } from "./Dropdown";
import { GameArt, hueStyle } from "./GameArt";
import { loadStats, resetStats } from "../lib/statsStore";
import { dailyStreak, emptyStats, totals, variantsOf, type Stats } from "../lib/stats";
import { addDays, dayIndex, todayKey, type DateKey } from "../lib/daily";
import { formatTime } from "../lib/format";

const WEEKS = 5;
const shortDate = (key: DateKey) =>
  new Date(dayIndex(key)! * 86_400_000).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** The last few weeks, Monday first, ending with the week that holds today. */
function calendarDays(today: DateKey) {
  const weekday = (dayIndex(today)! + 3) % 7; // 1970-01-01 was a Thursday; 0 = Monday
  const end = addDays(today, 6 - weekday);
  return Array.from({ length: WEEKS * 7 }, (_, i) => addDays(end, i - WEEKS * 7 + 1));
}

/** Shade steps for 0 to 6 daily puzzles on a day. */
const level = (count: number) => (count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4);

export function StatsPage() {
  const [today] = useState(todayKey);
  const [stats, setStats] = useState<Stats>();
  const [unavailable, setUnavailable] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [focusDay, setFocusDay] = useState<DateKey>();
  /** The puzzle whose table is shown. */
  const [picked, setPicked] = useState<GameId>(games[0].id);

  useEffect(() => {
    let mounted = true;
    loadStats()
      .then((value) => mounted && setStats(value))
      .catch(() => {
        if (!mounted) return;
        setStats(emptyStats());
        setUnavailable(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const days = useMemo(() => calendarDays(today), [today]);
  if (!stats)
    return (
      <div className="game-loading" role="status">
        Gathering your stats…
      </div>
    );

  const { solved, dailies, daysPlayed } = totals(stats);
  const streak = dailyStreak(stats, today);
  const count = (day: DateKey) => stats.dailies[day]?.length ?? 0;
  const shownDay = focusDay ?? today;
  const recentDone = days.filter((day) => day <= today && count(day) > 0).length;

  async function reset() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    try {
      await resetStats();
      setStats(emptyStats());
    } catch {
      setUnavailable(true);
    }
  }

  // Solves per puzzle, for the bars.
  const perGame = games.map((game) => ({
    game,
    solved: variantsOf(stats, game.id).reduce((sum, v) => sum + v.solved, 0),
  }));
  const most = Math.max(1, ...perGame.map((g) => g.solved));

  return (
    <div className="stats-page">
      <section className="stats-hero" aria-labelledby="stats-title">
        <div className="stats-hero-text">
          <p className="hub-kicker">A look back</p>
          <h1 id="stats-title">
            Your <em>stats.</em>
          </h1>
          <p className="stats-lede">
            Every puzzle you finish, kept on this device. No scores to chase, just a record of calm
            moments.
          </p>
        </div>
        <div className="stat-tiles" role="group" aria-label="Totals">
          <div className="stat-tile">
            <Trophy size={18} />
            <strong>{solved}</strong>
            <span>Puzzles solved</span>
          </div>
          <div className="stat-tile">
            <Sprout size={18} />
            <strong>{streak.current}</strong>
            <span>Day streak · best {streak.best}</span>
          </div>
          <div className="stat-tile">
            <CalendarDays size={18} />
            <strong>{dailies}</strong>
            <span>Daily puzzles done</span>
          </div>
          <div className="stat-tile">
            <Check size={18} />
            <strong>{daysPlayed}</strong>
            <span>Days played</span>
          </div>
        </div>
      </section>
      {unavailable && (
        <p className="stats-notice" role="status">
          Stats can't be saved in this browser right now, so nothing is shown.
        </p>
      )}

      <div className="stats-body">
        <section className="stats-calendar">
          <div className="section-heading">
            <h2>Daily puzzles, last {WEEKS} weeks</h2>
            <span>
              {recentDone} {recentDone === 1 ? "day" : "days"}
            </span>
          </div>
          <div className="calendar-weekdays" aria-hidden="true">
            {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
              <span key={i}>{day}</span>
            ))}
          </div>
          <div
            className="calendar-grid"
            role="img"
            aria-label={`Daily puzzles solved on ${recentDone} of the last ${WEEKS * 7} days`}
            onMouseLeave={() => setFocusDay(undefined)}
          >
            {days.map((day) => (
              <span
                key={day}
                className={`calendar-day l${level(count(day))} ${day === today ? "is-today" : ""} ${day > today ? "is-future" : ""}`}
                title={`${shortDate(day)}: ${count(day)} of ${games.length}`}
                onMouseEnter={() => day <= today && setFocusDay(day)}
              />
            ))}
          </div>
          <div className="calendar-foot">
            <span aria-live="polite">
              {shortDate(shownDay)}
              {shownDay === today ? " (today)" : ""}: {count(shownDay)} of {games.length} daily puzzles
            </span>
            <span className="calendar-legend" aria-hidden="true">
              Fewer
              {[0, 1, 2, 3, 4].map((l) => (
                <span key={l} className={`calendar-day l${l}`} />
              ))}
              More
            </span>
          </div>
        </section>

        <section className="stats-games" aria-label="Per puzzle">
          <div className="stats-games-head">
            <h2>By puzzle</h2>
            <Dropdown
              label="Puzzle"
              value={picked}
              options={perGame.map(({ game, solved: n }) => ({
                value: game.id,
                label: game.name,
                description: `${n} solved`,
              }))}
              onChange={setPicked}
            />
          </div>
          {/* Puzzles solved, one bar per puzzle (one colour: the names say which). Tap a row for its times. */}
          <ul className="stats-bars" aria-label="Puzzles solved, by puzzle">
            {perGame.map(({ game, solved: n }) => (
              <li key={game.id}>
                <button
                  type="button"
                  className={game.id === picked ? "picked" : ""}
                  aria-pressed={game.id === picked}
                  title={`${game.name}: ${n} solved`}
                  onClick={() => setPicked(game.id)}
                >
                  <span className="stats-bar-name">{game.name}</span>
                  <span className="stats-bar-track">
                    {n > 0 && <span className="stats-bar" style={{ width: `${(n / most) * 100}%` }} />}
                  </span>
                  <span className="stats-bar-value">{n}</span>
                </button>
              </li>
            ))}
          </ul>
          {games
            .filter((game) => game.id === picked)
            .map((game) => {
              const variants = variantsOf(stats, game.id);
              const total = variants.reduce((sum, v) => sum + v.solved, 0);
              const dailyDone = stats.dailies[today]?.includes(game.id);
              return (
                <article key={game.id} className="stats-game" style={hueStyle(game.id)}>
                  <div className="stats-game-head">
                    <span className="stats-game-art game-card-art">
                      <GameArt id={game.id} />
                    </span>
                    <div>
                      <h3>{game.name}</h3>
                      <span>
                        {total} solved{dailyDone ? " · today's daily done" : ""}
                      </span>
                    </div>
                  </div>
                  {variants.length ? (
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Puzzle</th>
                          <th scope="col">Solved</th>
                          <th scope="col" title="Fastest solve without hints">
                            Best
                          </th>
                          <th scope="col">Average</th>
                        </tr>
                      </thead>
                      <tbody>
                        {variants.map((v) => (
                          <tr key={v.key}>
                            <th scope="row">{v.label}</th>
                            <td>{v.solved}</td>
                            <td>{v.best === null ? "–" : formatTime(v.best)}</td>
                            <td>{formatTime(Math.round(v.totalTime / v.solved))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="stats-empty">
                      Nothing solved yet.{" "}
                      <a href={gameHref(game.id, true)}>
                        Try today's puzzle <ArrowRight size={13} />
                      </a>
                    </p>
                  )}
                </article>
              );
            })}
          <div className="stats-foot">
            <p className="stats-footnote">
              Best times only count puzzles finished without hints or undone mistakes.
            </p>
            <button className="tool-button" onClick={reset} onBlur={() => setConfirming(false)}>
              <RotateCcw size={14} />
              {confirming ? "Tap again to clear all stats" : "Reset stats"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
