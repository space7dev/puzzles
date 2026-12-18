import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { snapSelection } from "./logic";
import type { WordsGameState } from "../../types/words";

export type WordsBoardProps = {
  game: WordsGameState;
  cursor: number | null;
  anchor: number | null;
  onCursor: (cell: number) => void;
  onAnchor: (cell: number | null) => void;
  /** Returns true if the selection found a word. */
  onSubmit: (cells: number[]) => boolean;
};

/** Number of highlight colours; found words cycle through them. */
export const BAND_COLORS = 8;

type Drag = { start: number; end: number; pointerId: number; moved: boolean };

export function WordsBoard({ game, cursor, anchor, onCursor, onAnchor, onSubmit }: WordsBoardProps) {
  const { size, letters, words, found, hinted, status } = game;
  const solved = status === "solved";
  const board = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<number[] | null>(null);
  const [miss, setMiss] = useState<number[] | null>(null);

  useEffect(() => {
    if (cursor !== null && board.current?.contains(document.activeElement)) cells.current[cursor]?.focus();
  }, [cursor]);
  useEffect(() => {
    if (!miss) return;
    const timer = window.setTimeout(() => setMiss(null), 450);
    return () => window.clearTimeout(timer);
  }, [miss]);

  const tryCells = (selection: number[]) => {
    if (selection.length < 2) return;
    if (!onSubmit(selection)) setMiss(selection);
  };
  /** A tap (or Enter): first tap sets the anchor, second completes the line. */
  const tap = (cell: number) => {
    onCursor(cell);
    if (anchor === null) onAnchor(cell);
    else if (anchor === cell) onAnchor(null);
    else {
      tryCells(snapSelection(anchor, cell, size));
      onAnchor(null);
    }
  };
  const cellAt = (event: PointerEvent) => {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-cell]");
    return element && board.current?.contains(element) ? Number(element.dataset.cell) : null;
  };
  const endDrag = (commit: boolean) => {
    const current = drag.current;
    drag.current = null;
    setPreview(null);
    if (!current || !commit) return;
    if (!current.moved) tap(current.start);
    else {
      tryCells(snapSelection(current.start, current.end, size));
      onAnchor(null);
    }
  };

  const center = (cell: number) => [(cell % size) + 0.5, Math.floor(cell / size) + 0.5];
  const band = (line: number[], className: string, key: string | number) => {
    const [x1, y1] = center(line[0]);
    const [x2, y2] = center(line[line.length - 1]);
    return <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} className={className} />;
  };
  const selection = preview ?? (anchor !== null ? [anchor] : null);

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className="words-board"
          role="group"
          aria-label={`${size} by ${size} letter grid`}
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
          onPointerMove={(event) => {
            const current = drag.current;
            if (!current || event.pointerId !== current.pointerId) return;
            const cell = cellAt(event);
            if (cell === null || cell === current.end) return;
            current.end = cell;
            current.moved = true;
            setPreview(snapSelection(current.start, cell, size));
          }}
          onPointerUp={(event) => {
            if (event.pointerId === drag.current?.pointerId) endDrag(true);
          }}
          onPointerCancel={() => endDrag(false)}
          onLostPointerCapture={() => endDrag(true)}
        >
          <svg className="words-bands" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
            {found.map((index, order) => band(words[index].cells, `band c${order % BAND_COLORS}`, index))}
            {selection && band(selection, "band selecting", "selecting")}
            {miss && band(miss, "band miss", "miss")}
          </svg>
          {letters.map((letter, cell) => (
            <button
              key={cell}
              ref={(element) => {
                cells.current[cell] = element;
              }}
              type="button"
              data-cell={cell}
              className={[
                "words-cell",
                cell === cursor && !solved ? "cursor" : "",
                hinted.includes(cell) && !found.some((i) => words[i].cells[0] === cell) ? "hinted" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              tabIndex={cell === (cursor ?? 0) ? 0 : -1}
              aria-label={`${letter}, row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}${
                cell === anchor ? ", selection start" : ""
              }`}
              onPointerDown={(event) => {
                if (solved || event.button !== 0) return;
                board.current?.setPointerCapture(event.pointerId);
                drag.current = { start: cell, end: cell, pointerId: event.pointerId, moved: false };
              }}
              onClick={(event) => {
                // Pointer input is handled above; this is Enter/Space.
                if (event.detail === 0 && !solved) tap(cell);
              }}
            >
              {letter}
            </button>
          ))}
          {solved && <CompletionCelebration finish={{ kind: "words", size, words: found.map((index) => words[index].cells) }} />}
        </div>
      </div>
    </div>
  );
}
