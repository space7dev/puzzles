import { test } from "node:test";
import assert from "node:assert/strict";
import { CELEBRATIONS, CELEBRATION_DURATION, nextCelebration, particlesFor, pickCelebration } from "./celebrations";
import { setGardenEffects } from "./gardenEffects";
import { createRng } from "./rng";

test("a different effect from last time, and every effect gets picked", () => {
  const rng = createRng(1);
  const seen = new Set<string>();
  let last: string | null = null;
  for (let i = 0; i < 300; i++) {
    const next = pickCelebration(last, rng);
    assert.notEqual(next, last, "never the same twice in a row");
    seen.add(next);
    last = next;
  }
  assert.deepEqual([...seen].sort(), [...CELEBRATIONS].sort());
  // Unknown or missing "last" values are fine.
  assert.ok(CELEBRATIONS.includes(pickCelebration(null)));
  assert.ok(CELEBRATIONS.includes(pickCelebration("old-effect")));
  // Even a random source returning 1 stays in range.
  assert.ok(CELEBRATIONS.includes(pickCelebration("confetti", () => 0.9999999)));
});

test("with garden effects off, the 3D blossom is never picked", () => {
  setGardenEffects(false);
  try {
    for (let i = 0; i < 300; i++) assert.notEqual(nextCelebration(), "blossom");
    const rng = createRng(3);
    const allowed = CELEBRATIONS.filter((effect) => effect !== "blossom");
    for (let i = 0; i < 300; i++) assert.notEqual(pickCelebration(null, rng, allowed), "blossom");
  } finally {
    setGardenEffects(true);
  }
  // Back on, it's one of the choices again.
  const seen = new Set(Array.from({ length: 300 }, () => nextCelebration()));
  assert.ok(seen.has("blossom"));
});

test("every effect has pieces that finish before the effect is removed", () => {
  for (const effect of CELEBRATIONS) {
    const particles = particlesFor(effect, createRng(5));
    assert.ok(particles.length >= 18, `${effect} has pieces`);
    for (const { className, style } of particles) {
      assert.match(className, /^effect-particle /);
      const delay = parseInt(String(style.animationDelay ?? "0"), 10);
      const duration = parseInt(String(style.animationDuration), 10);
      assert.ok(delay + duration <= CELEBRATION_DURATION[effect], `${effect} piece ends in time`);
      assert.ok(style["--color"], `${effect} piece has a colour`);
    }
  }
  assert.equal(particlesFor("fireworks").length, 196, "the original fireworks: 7 bursts of 28");
});
