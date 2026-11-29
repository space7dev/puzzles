import { useEffect, useState } from "react";
import { fireworkBursts, fireworksDuration } from "../data/fireworks";
import type { FireworkStyle } from "../types/celebration";

export function Fireworks() {
  const [active, setActive] = useState(true);
  useEffect(() => {
    const timeout = window.setTimeout(
      () => setActive(false),
      fireworksDuration,
    );
    return () => window.clearTimeout(timeout);
  }, []);

  if (!active) return null;

  return (
    <div className="fireworks" aria-hidden="true">
      {fireworkBursts.map((burst, burstIndex) => (
        <div
          key={burstIndex}
          className="firework-burst"
          style={
            {
              left: `${burst.x}%`,
              top: `${burst.y}%`,
              "--burst-color": burst.color,
            } as FireworkStyle
          }
        >
          {Array.from({ length: 28 }, (_, index) => {
            const angle = (index / 28) * Math.PI * 2;
            const radius = index % 2 === 0 ? 102 : 67;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            return (
              <span
                key={index}
                className="firework-spark"
                style={
                  {
                    "--spark-x": `${x}px`,
                    "--spark-y": `${y}px`,
                    "--spark-fall": `${y + 36}px`,
                    animationDelay: `${burst.delay}ms`,
                  } as FireworkStyle
                }
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
