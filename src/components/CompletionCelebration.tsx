import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  CELEBRATION_DURATION,
  forcedCelebration,
  nextCelebration,
  particlesFor,
  rememberCelebration,
} from "../lib/celebrations";
import { gardenEffectsOn } from "../lib/gardenEffects";
import type { SolveFinish } from "../types/finish";
import { BlossomBurst } from "./BlossomBurst";
import { FINISH_DURATION, SolveStage } from "./SolveStage";

/**
 * The finish: a short message, and an effect over the board that removes
 * itself when it's done. A puzzle with its own 3D finish (`finish`) plays
 * that, when garden effects are on; otherwise it's one of the shared
 * effects, a different one from last time.
 */
export function CompletionCelebration({ finish }: { finish?: SolveFinish }) {
  const [own] = useState(
    () =>
      !!finish &&
      !forcedCelebration() &&
      gardenEffectsOn() &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  /** The 3D finish couldn't play (no WebGL): use a shared effect instead. */
  const [failed, setFailed] = useState(false);
  const special = own && !failed;
  const [effect] = useState(nextCelebration);
  const [particles] = useState(() => particlesFor(effect));
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!special) rememberCelebration(effect);
    const timeout = window.setTimeout(() => setPlaying(false), special ? FINISH_DURATION : CELEBRATION_DURATION[effect]);
    return () => window.clearTimeout(timeout);
  }, [effect, special]);

  return (
    <>
      {playing && (
        <div
          className={`celebration-effect ${special ? "solve-finish" : effect}`}
          data-effect={special ? `3d-${finish!.kind}` : effect}
          aria-hidden="true"
        >
          {special ? (
            <SolveStage finish={finish!} onFail={() => setFailed(true)} />
          ) : (
            <>
              {effect === "blossom" && <BlossomBurst />}
              {particles.map((particle, index) => (
                <span key={index} className={particle.className} style={particle.style} />
              ))}
            </>
          )}
        </div>
      )}
      <div className="celebration" role="status">
        <Sparkles size={22} />
        <span>Beautifully put together.</span>
      </div>
    </>
  );
}
