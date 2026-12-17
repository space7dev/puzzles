import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { colOf, rowOf } from "./logic";
import { conflictsOf, runStates, shapeOf } from "./state";
import type { SumsGameState } from "../../types/sums";

export type SumsBoardProps = {
  game: SumsGameState;
  selected: number | null;
  preparing: boolean;
  onSelect: (cell: number) => void;
};

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SumsBoard({ game, selected, preparing, onSelect }: SumsBoardProps) {
  const { size: n, white, entries, notes, status } = game;
  const solved = status === "solved";
  const grid = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const shape = useMemo(() => shapeOf(game), [game.white, game.size]);
  const conflicts = useMemo(() => conflictsOf(game, shape), [game, shape]);
  const states = useMemo(() => runStates(game, shape), [game, shape]);
  /** Clues held by each square: [across run, down run] (-1 for none). */
  const clues = useMemo(() => {
    const out = white.map(() => [-1, -1]);
    shape.runs.forEach(({ clue, across }, i) => (out[clue][across ? 0 : 1] = i));
    return out;
  }, [shape, white]);
  const related = useMemo(
    () => new Set(selected === null ? [] : shape.at[selected].flatMap((run) => (run >= 0 ? shape.runs[run].cells : []))),
    [selected, shape],
  );
  const first = white.indexOf(true);

  useEffect(() => {
    if (selected !== null && grid.current?.contains(document.activeElement)) cells.current[selected]?.focus();
  }, [selected]);

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={grid}
          className={`sums-board ${preparing ? "preparing" : ""}`}
          style={{ "--n": n } as CSSProperties}
          role="group"
          aria-label={`${n - 1} by ${n - 1} cross sums board`}
          aria-busy={preparing}
        >
          {white.map((open, cell) => {
            const where = `Row ${rowOf(cell, n)}, column ${colOf(cell, n)}`;
            if (!open) {
              const [across, down] = clues[cell];
              if (across < 0 && down < 0) return <div key={cell} className="sums-block" aria-hidden="true" />;
              const words = [
                across >= 0 && `across ${game.sums[across]}`,
                down >= 0 && `down ${game.sums[down]}`,
              ].filter(Boolean);
              return (
                <div key={cell} className="sums-clue" role="img" aria-label={`Clue: ${words.join(", ")}`}>
                  <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                    <line x1="0" y1="0" x2="1" y2="1" />
                  </svg>
                  {across >= 0 && <span className={`sums-across ${states[across]}`}>{game.sums[across]}</span>}
                  {down >= 0 && <span className={`sums-down ${states[down]}`}>{game.sums[down]}</span>}
                </div>
              );
            }
            const digit = entries[cell];
            const marks = notes[cell];
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                className={[
                  "sums-cell",
                  cell === selected && !solved ? "selected" : related.has(cell) && !solved ? "related" : "",
                  conflicts[cell] ? "conflict" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                tabIndex={cell === (selected ?? first) ? 0 : -1}
                aria-label={`${where}: ${digit ? digit : marks ? `notes ${NOTE_DIGITS.filter((d) => marks & (1 << d)).join(" ")}` : "empty"}${conflicts[cell] ? ", repeated in its run" : ""}`}
                disabled={preparing}
                onFocus={() => onSelect(cell)}
                onClick={() => onSelect(cell)}
              >
                {digit ? (
                  <span className="sums-digit">{digit}</span>
                ) : marks ? (
                  <span className="sums-notes" aria-hidden="true">
                    {NOTE_DIGITS.map((d) => (
                      <span key={d}>{marks & (1 << d) ? d : ""}</span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
          {solved && <CompletionCelebration finish={{ kind: "sums", size: n, runs: shape.runs }} />}
        </div>
      </div>
    </div>
  );
}
