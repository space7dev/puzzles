import { BarChart3, CalendarDays, Check, Shuffle } from "lucide-react";
import { dailyNumber, formatDailyDate, type DateKey } from "../lib/daily";
import { gameHref } from "../games/registry";
import type { GameId } from "../types/game";

/**
 * Replaces a game's "new puzzle" controls while playing the daily puzzle:
 * which day it is, what kind of puzzle, and what to do once it's solved.
 */
export function DailyPanel({
  game,
  date,
  details,
  solved,
}: {
  game: GameId;
  date: DateKey;
  details: string;
  solved: boolean;
}) {
  return (
    <section className="daily-panel" aria-label="Today's puzzle">
      <div className="daily-panel-top">
        <span className="daily-badge">
          <CalendarDays size={15} />
          Daily #{dailyNumber(date)}
        </span>
        <span>{details}</span>
      </div>
      <strong>{formatDailyDate(date)}</strong>
      {solved ? (
        <>
          <p className="daily-done">
            <Check size={15} /> Done for today. A new puzzle arrives at
            midnight.
          </p>
          <div className="daily-links">
            <a className="primary-button" href={gameHref(game)}>
              <Shuffle size={16} /> Free play
            </a>
            <a className="daily-link" href="#/stats">
              <BarChart3 size={15} /> Your stats
            </a>
          </div>
        </>
      ) : (
        <p>
          Everyone gets this same puzzle today. Solve it to keep your daily
          streak going; a new one arrives at midnight.
        </p>
      )}
    </section>
  );
}
