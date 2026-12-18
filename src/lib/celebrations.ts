import type { CSSProperties } from "react";
import { gardenEffectsOn } from "./gardenEffects";

/**
 * The effects that play when a puzzle is solved. One is picked at random
 * each time, never the same as the time before, so finishing a puzzle
 * doesn't always look the same.
 */
export const CELEBRATIONS = ["fireworks", "confetti", "petals", "bubbles", "stars", "ripples", "blossom"] as const;
export type Celebration = (typeof CELEBRATIONS)[number];

const LAST_KEY = "celebration:last";
/** Development only: set this in localStorage to always play one effect (used by the browser checks). */
const FORCE_KEY = "celebration:force";

const isCelebration = (value: unknown): value is Celebration => CELEBRATIONS.includes(value as Celebration);

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Effects that need the garden effects switch on (they use 3D). */
const GARDEN_ONLY: readonly Celebration[] = ["blossom"];

/** A random effect from `allowed`, different from `last`. `random` is injectable for tests. */
export function pickCelebration(
  last: unknown,
  random: () => number = Math.random,
  allowed: readonly Celebration[] = CELEBRATIONS,
): Celebration {
  const choices = allowed.filter((effect) => effect !== last);
  return choices[Math.floor(random() * choices.length) % choices.length];
}

/** Development only: the effect the browser checks asked for, if any (it also replaces a puzzle's own finish). */
export function forcedCelebration(): Celebration | null {
  if (!import.meta.env?.DEV) return null;
  const forced = read(FORCE_KEY);
  return isCelebration(forced) ? forced : null;
}

/**
 * The effect for this solve, avoiding the one shown last time (remembered
 * across visits), and without the 3D one when garden effects are off.
 */
export function nextCelebration(): Celebration {
  const forced = forcedCelebration();
  if (forced) return forced;
  const allowed = gardenEffectsOn() ? CELEBRATIONS : CELEBRATIONS.filter((effect) => !GARDEN_ONLY.includes(effect));
  return pickCelebration(read(LAST_KEY), Math.random, allowed);
}

export function rememberCelebration(effect: Celebration) {
  try {
    localStorage.setItem(LAST_KEY, effect);
  } catch {
    /* storage unavailable: variety within this visit is still fine */
  }
}

export type Particle = { className: string; style: CSSProperties & Record<`--${string}`, string> };

/** How long each effect runs before it's removed, in milliseconds. */
export const CELEBRATION_DURATION: Record<Celebration, number> = {
  fireworks: 5200,
  confetti: 5800,
  petals: 7500,
  bubbles: 6200,
  stars: 5200,
  ripples: 6400,
  blossom: 6500,
};

const PALETTE = ["#ffd36b", "#9ce9dc", "#f8a6cd", "#b9d98b", "#b6bbff", "#ffb38a", "#a6efd3"];
const pick = <T,>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)];
const between = (low: number, high: number, random: () => number) => low + random() * (high - low);
const px = (value: number) => `${value.toFixed(1)}px`;
const ms = (value: number) => `${Math.round(value)}ms`;
const pct = (value: number) => `${value.toFixed(1)}%`;

/** Fireworks: seven bursts of 28 sparks around the board (the original effect). */
const BURSTS = [
  { x: 24, y: 30, delay: 650, color: "#ffd36b" },
  { x: 76, y: 24, delay: 1000, color: "#9ce9dc" },
  { x: 50, y: 49, delay: 1450, color: "#f8a6cd" },
  { x: 20, y: 65, delay: 2000, color: "#b9d98b" },
  { x: 80, y: 60, delay: 2400, color: "#ffd36b" },
  { x: 48, y: 20, delay: 2900, color: "#b6bbff" },
  { x: 52, y: 55, delay: 3500, color: "#a6efd3" },
];

/** The pieces of an effect: one element each, positioned and timed with CSS variables. */
export function particlesFor(effect: Celebration, random: () => number = Math.random): Particle[] {
  switch (effect) {
    case "fireworks":
      return BURSTS.flatMap((burst) =>
        Array.from({ length: 28 }, (_, index) => {
          const angle = (index / 28) * Math.PI * 2;
          const radius = index % 2 === 0 ? 102 : 67;
          const y = Math.sin(angle) * radius;
          return {
            className: "effect-particle firework-spark",
            style: {
              left: pct(burst.x),
              top: pct(burst.y),
              animationDuration: ms(1500),
              animationDelay: ms(burst.delay),
              "--color": burst.color,
              "--spark-x": px(Math.cos(angle) * radius),
              "--spark-y": px(y),
              "--spark-fall": px(y + 36),
            },
          };
        }),
      );
    case "confetti":
      // Paper pieces falling and twirling from the top edge.
      return Array.from({ length: 72 }, () => ({
        className: "effect-particle confetti-piece",
        style: {
          left: pct(between(2, 98, random)),
          width: px(between(5, 9, random)),
          height: px(between(9, 14, random)),
          animationDuration: ms(between(2600, 4200, random)),
          animationDelay: ms(between(300, 1500, random)),
          "--color": pick(PALETTE, random),
          "--drift": px(between(-70, 70, random)),
          "--spin": `${Math.round(between(360, 1260, random)) * (random() < 0.5 ? -1 : 1)}deg`,
          "--flip": `${Math.round(between(180, 900, random))}deg`,
        },
      }));
    case "petals":
      // Soft petals drifting down and across, swaying as they go.
      return Array.from({ length: 30 }, () => ({
        className: "effect-particle petal",
        style: {
          left: pct(between(-10, 85, random)),
          width: px(between(10, 16, random)),
          height: px(between(14, 22, random)),
          animationDuration: ms(between(4000, 5600, random)),
          animationDelay: ms(between(200, 1800, random)),
          "--color": pick(["#f8bfd4", "#fbd3dd", "#ffe1c7", "#fff3f6", "#f3a9c4"], random),
          "--drift": px(between(60, 160, random)),
          "--sway": px(between(14, 30, random)),
          "--spin": `${Math.round(between(120, 420, random))}deg`,
        },
      }));
    case "bubbles":
      // Bubbles rising from the bottom, wobbling, then popping.
      return Array.from({ length: 30 }, () => {
        const size = between(10, 34, random);
        return {
          className: "effect-particle bubble",
          style: {
            left: pct(between(4, 92, random)),
            width: px(size),
            height: px(size),
            animationDuration: ms(between(2800, 4400, random)),
            animationDelay: ms(between(200, 1600, random)),
            "--color": pick(PALETTE, random),
            "--wobble": px(between(8, 22, random)),
            "--rise": pct(between(55, 105, random)),
          },
        };
      });
    case "stars":
      // Stars twinkling all over, and a few shooting stars.
      return [
        ...Array.from({ length: 44 }, () => {
          const size = px(between(14, 30, random));
          return {
            className: "effect-particle twinkle",
            style: {
              left: pct(between(4, 96, random)),
              top: pct(between(4, 96, random)),
              width: size,
              height: size,
              animationDuration: ms(between(1000, 1600, random)),
              animationDelay: ms(between(300, 3300, random)),
              "--color": pick(["#ffc93c", "#ffb627", "#ffd966", "#a9b4ff", "#ffe48a"], random),
            },
          };
        }),
        ...Array.from({ length: 4 }, (_, i) => ({
          className: "effect-particle shooting-star",
          style: {
            left: pct(between(-10, 45, random)),
            top: pct(between(2, 45, random)),
            animationDuration: ms(1100),
            animationDelay: ms(500 + i * 900 + between(0, 300, random)),
            "--color": "#fff4c2",
          },
        })),
      ];
    case "ripples":
      // Rings spreading out from a few spots, like drops on still water.
      return Array.from({ length: 6 }, (_, spot) => {
        const left = pct(between(15, 85, random));
        const top = pct(between(15, 85, random));
        const color = pick(["#5fa8e0", "#4fbf9a", "#ef8fb7", "#9b8cf0", "#f2b33d"], random);
        return Array.from({ length: 3 }, (_, ring) => ({
          className: "effect-particle ripple",
          style: {
            left,
            top,
            animationDuration: ms(2200),
            animationDelay: ms(300 + spot * 650 + ring * 260),
            "--color": color,
          },
        }));
      }).flat();
    case "blossom":
      // Petals bloom out of the board in 3D (BlossomBurst); this is the glowing
      // pollen that rises after them, and all there is without WebGL.
      return Array.from({ length: 26 }, () => {
        const size = px(between(5, 11, random));
        return {
          className: "effect-particle pollen",
          style: {
            left: pct(between(22, 78, random)),
            top: pct(between(40, 80, random)),
            width: size,
            height: size,
            animationDuration: ms(between(2400, 3700, random)),
            animationDelay: ms(between(700, 2700, random)),
            "--color": pick(["#ffd36b", "#9ce9dc", "#f8a6cd", "#b6bbff", "#ffe9a8"], random),
            "--drift": px(between(-50, 50, random)),
            "--rise": px(between(70, 190, random)),
          },
        };
      });
  }
}
