import { useEffect, useRef } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { boxOf, colOf, rowOf } from "./logic";

export type SudokuBoardProps = {
  values: number[];
  givens: number[];
  notes: number[];
  selected: number | null;
  conflicts: Set<number>;
  solved: boolean;
  preparing: boolean;
  onSelect: (cell: number) => void;
};

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SudokuBoard({
  values,
  givens,
  notes,
  selected,
  conflicts,
  solved,
  preparing,
  onSelect,
}: SudokuBoardProps) {
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const focusCell = selected ?? 0;

  // Keyboard focus follows the selection once the player is inside the grid.
  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement))
      cells.current[selected]?.focus();
  }, [selected]);

  const selectedValue = selected !== null ? values[selected] : 0;
  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className={`sudoku-board ${preparing ? "preparing" : ""}`}
          role="group"
          aria-label="Sudoku board"
          aria-busy={preparing}
        >
          {values.map((value, cell) => {
            const row = rowOf(cell);
            const col = colOf(cell);
            const related =
              selected !== null &&
              cell !== selected &&
              (rowOf(selected) === row ||
                colOf(selected) === col ||
                boxOf(selected) === boxOf(cell));
            const classes = [
              "sudoku-cell",
              givens[cell] ? "given" : value ? "entry" : "",
              cell === selected && !solved ? "selected" : "",
              related && !solved ? "related" : "",
              value && value === selectedValue && cell !== selected && !solved
                ? "same-digit"
                : "",
              conflicts.has(cell) ? "conflict" : "",
              col % 3 === 2 && col < 8 ? "box-right" : "",
              row % 3 === 2 && row < 8 ? "box-bottom" : "",
            ];
            const marks = DIGITS.filter((d) => notes[cell] & (1 << d));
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
                aria-label={`Row ${row + 1}, column ${col + 1}: ${
                  value || "empty"
                }${givens[cell] ? ", given" : ""}${
                  conflicts.has(cell) ? ", conflict" : ""
                }${!value && marks.length ? `, notes ${marks.join(" ")}` : ""}`}
                onClick={() => onSelect(cell)}
              >
                {value ? (
                  <span className="sudoku-digit">{value}</span>
                ) : marks.length ? (
                  <span className="sudoku-notes" aria-hidden="true">
                    {DIGITS.map((d) => (
                      <span key={d}>{notes[cell] & (1 << d) ? d : ""}</span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
          {solved && <CompletionCelebration finish={{ kind: "sudoku", size: 9 }} />}
        </div>
      </div>
    </div>
  );
}
