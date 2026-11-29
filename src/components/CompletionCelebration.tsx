import { Sparkles } from "lucide-react";
import { Fireworks } from "./Fireworks";

export function CompletionCelebration() {
  return (
    <>
      <Fireworks />
      <div className="celebration" role="status">
        <Sparkles size={22} />
        <span>Beautifully put together.</span>
      </div>
    </>
  );
}
