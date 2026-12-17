import { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";
import { gardenEffectsOn, setGardenEffects, subscribeGardenEffects } from "../lib/gardenEffects";

/** Header switch for the 3D garden: the fireflies and petals, and the blossom finish. */
export function GardenEffectsToggle() {
  const on = useSyncExternalStore(subscribeGardenEffects, gardenEffectsOn);
  return (
    <button
      className="theme-toggle garden-toggle"
      type="button"
      aria-pressed={on}
      aria-label="Garden effects"
      title={on ? "Garden effects on: fireflies, petals and the blossom finish" : "Garden effects off"}
      onClick={() => setGardenEffects(!on)}
    >
      <Sparkles size={17} />
    </button>
  );
}
