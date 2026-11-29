import { Eraser, Lightbulb, PencilLine, Undo2 } from "lucide-react";

export type NumberPadProps = {
  counts: number[];
  notesMode: boolean;
  disabled: boolean;
  canUndo: boolean;
  onDigit: (digit: number) => void;
  onErase: () => void;
  onUndo: () => void;
  onToggleNotes: () => void;
  onHint: () => void;
};

export function NumberPad({
  counts,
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
    <div className="sudoku-pad">
      <div className="sudoku-digits" role="group" aria-label="Numbers">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
          const left = Math.max(0, 9 - counts[digit]);
          return (
            <button
              key={digit}
              type="button"
              className={left === 0 ? "done" : ""}
              disabled={disabled}
              aria-label={`${notesMode ? "Note" : "Enter"} ${digit}, ${left} left`}
              onClick={() => onDigit(digit)}
            >
              <strong>{digit}</strong>
              <small aria-hidden="true">{left}</small>
            </button>
          );
        })}
      </div>
      <div className="sudoku-tools">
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
