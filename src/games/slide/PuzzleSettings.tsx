import { Grid2X2 } from "lucide-react";
import type { PuzzleSettingsProps } from "../../types/components";
export function PuzzleSettings({
  size,
  setSize,
  numbers,
  setNumbers,
}: PuzzleSettingsProps) {
  return (
    <section className="settings">
      <div className="section-heading">
        <h2>Make it your own</h2>
        <span>02</span>
      </div>
      <div className="setting-label">
        <Grid2X2 size={16} />
        <span>Grid size</span>
        <small>
          {size === 3
            ? "A gentle start"
            : size === 4
              ? "A little challenge"
              : "For the patient mind"}
        </small>
      </div>
      <div className="size-options">
        {[3, 4, 5, 6].map((value) => (
          <button
            key={value}
            aria-pressed={size === value}
            className={size === value ? "active" : ""}
            onClick={() => setSize(value)}
          >
            {value} × {value}
          </button>
        ))}
      </div>
      <div className="number-setting">
        <div>
          <strong>Tile numbers</strong>
          <p>A little help finding your way</p>
        </div>
        <button
          className={`switch ${numbers ? "on" : ""}`}
          role="switch"
          aria-checked={numbers}
          aria-label="Tile numbers"
          onClick={() => setNumbers(!numbers)}
        >
          <span />
        </button>
      </div>
    </section>
  );
}
