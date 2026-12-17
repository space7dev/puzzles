import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  CELEBRATION_DURATION,
  nextCelebration,
  particlesFor,
  rememberCelebration,
} from "../lib/celebrations";
import { BlossomBurst } from "./BlossomBurst";

/**
 * The finish: one of several effects over the board (a different one from
 * last time) and a short message. The effect removes itself when it's done.
 */
export function CompletionCelebration() {
  const [effect] = useState(nextCelebration);
  const [particles] = useState(() => particlesFor(effect));
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    rememberCelebration(effect);
    const timeout = window.setTimeout(() => setPlaying(false), CELEBRATION_DURATION[effect]);
    return () => window.clearTimeout(timeout);
  }, [effect]);

  return (
    <>
      {playing && (
        <div className={`celebration-effect ${effect}`} data-effect={effect} aria-hidden="true">
          {effect === "blossom" && <BlossomBurst />}
          {particles.map((particle, index) => (
            <span key={index} className={particle.className} style={particle.style} />
          ))}
        </div>
      )}
      <div className="celebration" role="status">
        <Sparkles size={22} />
        <span>Beautifully put together.</span>
      </div>
    </>
  );
}
