import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { cageLabel } from "./logic";
import type { Cage } from "../../types/cages";

const opWords = { "+": "add to", "-": "differ by", "×": "multiply to", "÷": "divide to", "=": "is" } as const;

export type CagesBoardProps = {
  size: number;
  cages: Cage[];
  values: number[];
  givens: Set<number>;
  notes: number[];
  selected: number | null;
  conflicts: { cells: Set<number>; cages: Set<number> };
  solved: boolean;
  preparing: boolean;
  onSelect: (cell: number) => void;
};

/** The grid: thick lines around each cage, its target in its first cell. */
export function CagesBoard({
  size,
  cages,
  values,
  givens,
  notes,
  selected,
  conflicts,
  solved,
  preparing,
  onSelect,
}: CagesBoardProps) {
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const focusCell = selected ?? 0;

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement)) cells.current[selected]?.focus();
  }, [selected]);

  const cageOf = useMemo(() => {
    const owner: number[] = [];
    cages.forEach((cage, i) => cage.cells.forEach((cell) => (owner[cell] = i)));
    return owner;
  }, [cages]);
  const numbers = Array.from({ length: size }, (_, i) => i + 1);
  const selectedCage = selected !== null ? cageOf[selected] : -1;

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className={`cages-board ${preparing ? "preparing" : ""}`}
          style={{ "--n": size } as CSSProperties}
          role="group"
          aria-label="Math Cages board"
          aria-busy={preparing}
        >
          {values.map((value, cell) => {
            const row = Math.floor(cell / size);
            const col = cell % size;
            const cageIndex = cageOf[cell];
            const cage = cages[cageIndex];
            const first = cage?.cells[0] === cell;
            const differs = (other: number) => cageOf[other] !== cageIndex;
            const classes = [
              "cages-cell",
              givens.has(cell) ? "given" : value ? "entry" : "",
              cell === selected && !solved ? "selected" : "",
              selected !== null && cell !== selected && !solved &&
              (Math.floor(selected / size) === row || selected % size === col)
                ? "related"
                : "",
              cageIndex === selectedCage && !solved ? "in-cage" : "",
              conflicts.cells.has(cell) ? "conflict" : "",
              col < size - 1 && differs(cell + 1) ? "edge-right" : "",
              row < size - 1 && differs(cell + size) ? "edge-bottom" : "",
            ];
            const marks = numbers.filter((d) => notes[cell] & (1 << d));
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                className={classes.filter(Boolean).join(" ")}
                tabIndex={cell === focusCell ? 0 : -1}
                aria-current={cell === selected ? "true" : undefined}
                aria-label={`Row ${row + 1}, column ${col + 1}: ${value || "empty"}${
                  givens.has(cell) ? ", given" : ""
                }${cage ? `. Cage of ${cage.cells.length}: ${cage.op === "=" ? "the number" : "numbers"} ${opWords[cage.op]} ${cage.target}` : ""}${
                  conflicts.cells.has(cell) ? ", conflict" : ""
                }${!value && marks.length ? `, notes ${marks.join(" ")}` : ""}`}
                onClick={() => onSelect(cell)}
              >
                {/* One-cell cages are filled in, so their number is the label. */}
                {first && cage && cage.op !== "=" && (
                  <span
                    className={`cage-label ${conflicts.cages.has(cageIndex) ? "wrong" : ""}`}
                    aria-hidden="true"
                  >
                    {cageLabel(cage)}
                  </span>
                )}
                {value ? (
                  <span className="cages-number">{value}</span>
                ) : marks.length ? (
                  <span className="cages-notes" aria-hidden="true">
                    {numbers.map((d) => (
                      <span key={d}>{notes[cell] & (1 << d) ? d : ""}</span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
          {solved && <CompletionCelebration finish={{ kind: "cages", size, cages }} />}
        </div>
      </div>
    </div>
  );
}
