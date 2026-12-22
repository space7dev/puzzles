import { useEffect, useState } from "react";
import { ArrowRight, Check, Flower2, Sprout, TreeDeciduous } from "lucide-react";
import { gameHref, games } from "../games/registry";
import { GrowingGarden } from "./GrowingGarden";
import { loadStats } from "../lib/statsStore";
import { dailyStreak, emptyStats, totals, type Stats } from "../lib/stats";
import { gardenPlots, treeGrowth } from "../lib/garden";
import { todayKey } from "../lib/daily";

const WEEKS = 4;

/**
 * Your garden: every daily puzzle you solve plants a flower. The last four
 * weeks grow in a bed, and a tree grows from every daily ever solved.
 */
export function GardenPage() {
  const [today] = useState(todayKey);
  const [stats, setStats] = useState<Stats>();

  useEffect(() => {
    let mounted = true;
    loadStats()
      .then((value) => mounted && setStats(value))
      .catch(() => mounted && setStats(emptyStats()));
    return () => {
      mounted = false;
    };
  }, []);

  if (!stats)
    return (
      <div className="game-loading" role="status">
        Walking out to the garden…
      </div>
    );

  const planted = totals(stats).dailies;
  const streak = dailyStreak(stats, today);
  const tree = treeGrowth(planted);
  const plots = gardenPlots(stats, today, WEEKS);
  const thisWeek = plots.slice(-7).reduce((sum, plot) => sum + plot.flowers.length, 0);
  const doneToday = stats.dailies[today] ?? [];
  const next = games.find((game) => !doneToday.includes(game.id));

  return (
    <div className="garden-page">
      <section className="stats-hero garden-hero" aria-labelledby="garden-title">
        <div className="stats-hero-text">
          <p className="hub-kicker">Grown from your daily puzzles</p>
          <h1 id="garden-title">
            Your <em>garden.</em>
          </h1>
          <p className="stats-lede">
            Every daily puzzle you solve plants a flower in its own colour. The tree grows with every
            one, and fireflies come out for your streak.
          </p>
        </div>
        <div className="stat-tiles" role="group" aria-label="Your garden">
          <div className="stat-tile">
            <Flower2 size={18} />
            <strong>{planted}</strong>
            <span>Flowers grown</span>
          </div>
          <div className="stat-tile">
            <Sprout size={18} />
            <strong>{streak.current}</strong>
            <span>Day streak · best {streak.best}</span>
          </div>
          <div className="stat-tile">
            <Check size={18} />
            <strong>{thisWeek}</strong>
            <span>This week</span>
          </div>
          <div className="stat-tile">
            <TreeDeciduous size={18} />
            <strong className="stat-word">{tree.stage}</strong>
            <span>Your tree</span>
          </div>
        </div>
      </section>

      <section className="garden-bed" aria-labelledby="garden-bed-title">
        <div className="section-heading">
          <h2 id="garden-bed-title">The last {WEEKS} weeks</h2>
          <span className="garden-hint">This week at the front, Monday on the left. Point at a day to see what grew.</span>
        </div>
        <GrowingGarden stats={stats} today={today} weeks={WEEKS} />
        <div className="garden-foot">
          <span>
            {doneToday.length} of {games.length} planted today
          </span>
          {next ? (
            <a className="hub-cta" href={gameHref(next.id, true)}>
              {doneToday.length ? "Plant the next one" : "Plant today's first flower"} <ArrowRight size={16} />
            </a>
          ) : (
            <span className="garden-done">
              <Check size={15} /> Every flower planted today
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
