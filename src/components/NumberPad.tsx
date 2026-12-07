import type { CSSProperties } from "react";
import { Eraser, Lightbulb, PencilLine, Undo2 } from "lucide-react";
import "../styles/number-pad.css";

export type NumberPadProps = {
  /** Highest number (9 for Sudoku; the grid size for Math Cages). */
  max?: number;
  /** How many of each number are on the board (index 1..max). */
  counts: number[];
  /** Show how many of each number are left (Sudoku-style puzzles, where each appears max times). */
  showLeft?: boolean;
  notesMode: boolean;
  disabled: boolean;
  canUndo: boolean;
  onDigit: (digit: number) => void;
  onErase: () => void;
  onUndo: () => void;
  onToggleNotes: () => void;
  onHint: () => void;
};

/** Numbers 1..max with how many are left, plus undo, erase, notes and hint. */
export function NumberPad({
  max = 9,
  counts,
  showLeft = true,
  notesMode,
  disabled,
  canUndo,
  onDigit,
  onErase,
  onUndo,
  onToggleNotes,
  onHint,
}: NumberPadProps) {
  return (
    <div className="number-pad" style={{ "--numbers": max } as CSSProperties}>
      <div className="number-pad-digits" role="group" aria-label="Numbers">
        {Array.from({ length: max }, (_, i) => i + 1).map((digit) => {
          // Each number appears once per row: max times in all.
          const left = Math.max(0, max - (counts[digit] ?? 0));
          return (
            <button
              key={digit}
              type="button"
              className={showLeft && left === 0 ? "done" : ""}
              disabled={disabled}
              aria-label={`${notesMode ? "Note" : "Enter"} ${digit}${showLeft ? `, ${left} left` : ""}`}
              onClick={() => onDigit(digit)}
            >
              <strong>{digit}</strong>
              {showLeft && <small aria-hidden="true">{left}</small>}
            </button>
          );
        })}
      </div>
      <div className="number-pad-tools">
        <button type="button" disabled={disabled || !canUndo} onClick={onUndo}>
          <Undo2 size={17} /> Undo
        </button>
        <button type="button" disabled={disabled} onClick={onErase}>
          <Eraser size={17} /> Erase
        </button>
        <button
          type="button"
          className={notesMode ? "pressed" : ""}
          aria-pressed={notesMode}
          disabled={disabled}
          onClick={onToggleNotes}
        >
          <PencilLine size={17} /> Notes {notesMode ? "on" : "off"}
        </button>
        <button type="button" disabled={disabled} onClick={onHint}>
          <Lightbulb size={17} /> Hint
        </button>
      </div>
    </div>
  );
}
