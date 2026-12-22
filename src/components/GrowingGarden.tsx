import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { games } from "../games/registry";
import { GAME_HUES } from "./GameArt";
import { gardenEffectsOn, subscribeGardenEffects } from "../lib/gardenEffects";
import { isDarkTheme } from "../lib/theme";
import {
  blossomCount,
  flowerKey,
  flowerSpot,
  gardenPlots,
  loadSeen,
  newFlowers,
  plotDate,
  saveSeen,
  treeGrowth,
  type Plot,
} from "../lib/garden";
import { dailyStreak, totals, type Stats } from "../lib/stats";
import type { DateKey } from "../lib/daily";
import type { GameCategory, GameId } from "../types/game";
import type { FlowerShape, GardenData, GrowingGarden as Scene } from "../three/growingGarden";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Each kind of puzzle grows its own kind of flower. */
const SHAPES: Record<GameCategory, FlowerShape> = {
  Pictures: "tulip",
  Logic: "daisy",
  Spatial: "bell",
  Words: "star",
};
const gameOf = (id: GameId) => games.find((game) => game.id === id)!;
const flowerHeight = (id: GameId) => ((games.findIndex((game) => game.id === id) * 7) % 13) / 12;

function useDarkTheme() {
  const [dark, setDark] = useState(isDarkTheme);
  useEffect(() => {
    const watch = new MutationObserver(() => setDark(isDarkTheme()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return dark;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION).matches);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

const describePlot = (plot: Plot, today: boolean) =>
  `${plotDate(plot.date)}${today ? " (today)" : ""}: ${
    plot.future
      ? "still to come"
      : plot.flowers.length
        ? `${plot.flowers.length} ${plot.flowers.length === 1 ? "flower" : "flowers"}`
        : "nothing planted"
  }`;

/**
 * The garden grown from your daily puzzles (see lib/garden.ts): in 3D when
 * garden effects are on and WebGL works, otherwise as a flat drawing. On
 * the garden page, pointing at a day shows what grew there.
 */
export function GrowingGarden({
  stats,
  today,
  weeks,
  compact = false,
}: {
  stats: Stats;
  today: DateKey;
  weeks: number;
  compact?: boolean;
}) {
  const effects = useSyncExternalStore(subscribeGardenEffects, gardenEffectsOn);
  const dark = useDarkTheme();
  const reduced = useReducedMotion();
  const container = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);

  const plots = useMemo(() => gardenPlots(stats, today, weeks), [stats, today, weeks]);
  /** Flowers to grow in: worked out once, so a theme change doesn't replay them. */
  const fresh = useRef<Set<string> | null>(null);
  fresh.current ??= newFlowers(plots, loadSeen());

  const data = useMemo<GardenData>(() => {
    const solved = totals(stats).dailies;
    return {
      weeks,
      plots: plots.map((plot) => ({
        row: plot.row,
        column: plot.column,
        today: plot.today,
        future: plot.future,
        flowers: plot.flowers.map((id) => ({
          key: flowerKey(plot.date, id),
          hue: GAME_HUES[id],
          shape: SHAPES[gameOf(id).category],
          spot: flowerSpot(id),
          height: flowerHeight(id),
        })),
      })),
      fresh: new Set(),
      tree: compact ? null : { growth: treeGrowth(solved).growth, blossoms: blossomCount(stats) },
      fireflies: dailyStreak(stats, today).current,
    };
  }, [plots, stats, today, weeks, compact]);

  // The home-screen preview only grows where the tile has room for it (not
  // when hidden on phones, where it would use up the new flowers unseen).
  const [roomy, setRoomy] = useState(!compact);
  useEffect(() => {
    if (!compact || !container.current) return;
    const element = container.current;
    const watch = new ResizeObserver(() =>
      setRoomy(element.clientWidth >= 180 && element.clientHeight >= 72),
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [compact, effects, failed]);

  const show3d = effects && !failed && roomy;
  useEffect(() => {
    if (!show3d) return;
    let cancelled = false;
    let created: Scene | undefined;
    import("../three/growingGarden")
      .then(({ createGrowingGarden }) => {
        if (cancelled || !stage.current) return;
        created = createGrowingGarden(
          stage.current,
          { ...data, fresh: fresh.current ?? new Set() },
          { dark, moving: !reduced, compact },
        );
        scene.current = created;
        // They've been seen growing now; next time they're simply there.
        fresh.current = new Set();
        saveSeen(plots);
        setReady(true);
      })
      .catch((error) => {
        if (import.meta.env.DEV) console.warn("Garden unavailable:", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      created?.dispose();
      scene.current = null;
      setReady(false);
    };
    // `reduced` is handled below without rebuilding the garden.
  }, [show3d, data, dark, compact]);

  useEffect(() => {
    scene.current?.setMotion(!reduced);
  }, [reduced]);

  // Without 3D (on the garden page) the flowers show as they are; nothing is left to grow in.
  useEffect(() => {
    if (!show3d && !compact) saveSeen(plots);
  }, [show3d, compact, plots]);

  function point(event: PointerEvent<HTMLDivElement>) {
    if (compact || !scene.current || !container.current) return;
    const index = scene.current.plotAt(event.clientX, event.clientY);
    scene.current.highlight(index);
    const box = container.current.getBoundingClientRect();
    setHover(index === null ? null : { index, x: event.clientX - box.left, y: event.clientY - box.top });
  }
  function leave() {
    scene.current?.highlight(null);
    setHover(null);
  }

  const flowers = plots.reduce((sum, plot) => sum + plot.flowers.length, 0);
  const label = `Your garden: ${flowers} ${flowers === 1 ? "flower" : "flowers"} from daily puzzles in the last ${weeks} weeks, ${
    plots.find((plot) => plot.today)?.flowers.length ?? 0
  } of ${games.length} planted today.`;
  const hovered = hover ? plots[hover.index] : undefined;

  if (compact && (!effects || failed)) return null;
  return (
    <div
      ref={container}
      className={`growing-garden${compact ? " compact" : ""}${ready ? " ready" : ""}`}
      role="img"
      aria-label={label}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={leave}
    >
      {show3d ? (
        <div ref={stage} className="growing-garden-stage" />
      ) : (
        !compact && <GardenSketch plots={plots} weeks={weeks} />
      )}
      {hovered && hover && (
        <div
          className="growing-garden-tip"
          style={{ left: hover.x, top: hover.y }}
          aria-hidden="true"
        >
          <strong>{describePlot(hovered, hovered.today)}</strong>
          {hovered.flowers.length > 0 && (
            <span className="growing-garden-tip-list">
              {hovered.flowers.map((id) => (
                <span key={id} style={{ color: GAME_HUES[id] }}>
                  <i style={{ background: GAME_HUES[id] }} />
                  {gameOf(id).name}
                </span>
              ))}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** The garden as a flat drawing, from above: one square per day, a dot per flower. */
function GardenSketch({ plots, weeks }: { plots: Plot[]; weeks: number }) {
  const size = 100;
  return (
    <svg className="garden-sketch" viewBox={`-8 -8 ${7 * size + 16} ${weeks * size + 16}`} aria-hidden="true">
      {plots.map((plot) => {
        const x = plot.column * size;
        const y = plot.row * size;
        return (
          <g key={plot.date} className={`garden-sketch-plot${plot.future ? " future" : ""}${plot.today ? " today" : ""}`}>
            <title>{describePlot(plot, plot.today)}</title>
            <rect x={x + 4} y={y + 4} width={size - 8} height={size - 8} rx={14} />
            {plot.flowers.map((id) => {
              const [dx, dy] = flowerSpot(id);
              return (
                <circle
                  key={id}
                  cx={x + size / 2 + dx * (size - 16)}
                  cy={y + size / 2 + dy * (size - 16)}
                  r={6.5}
                  fill={GAME_HUES[id]}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
