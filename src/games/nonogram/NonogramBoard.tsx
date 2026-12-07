import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { X } from "lucide-react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { cluesFor, colOfGrid, rowOfGrid } from "./logic";
import { lineMatches, strokeCells, strokeTargets, strokeValue } from "./state";
import type { NonogramMode } from "./useNonogram";
import type { Mark, NonogramGameState } from "../../types/nonogram";

export type NonogramBoardProps = {
  game: NonogramGameState;
  selected: number | null;
  mode: NonogramMode;
  preparing: boolean;
  pictureSrc?: string;
  onSelect: (cell: number) => void;
  onPaint: (cells: number[], value: Mark) => void;
  onToggle: (cell: number) => void;
};

type Stroke = {
  start: number;
  end: number;
  value: Mark;
  startMark: Mark;
  pointerId: number;
};

/** Width of a clue in cell units (numbers plus gaps), for the layout. */
const clueWidth = (clue: number[]) =>
  (clue.length ? clue : [0]).reduce((w, n) => w + String(n).length * 0.3 + 0.24, 0.3);

export function NonogramBoard({
  game,
  selected,
  mode,
  preparing,
  pictureSrc,
  onSelect,
  onPaint,
  onToggle,
}: NonogramBoardProps) {
  const { size, marks, givens, status } = game;
  const clues = useMemo(() => cluesFor(game.solution, size), [game.solution, size]);
  const locked = useMemo(() => new Set(givens), [givens]);
  const [stroke, setStrokeState] = useState<Stroke | null>(null);
  // The ref is the source of truth (events can arrive before a re-render).
  const active = useRef<Stroke | null>(null);
  const setStroke = (next: Stroke | null) => {
    active.current = next;
    setStrokeState(next);
  };
  const board = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const solved = status === "solved";

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement))
      cells.current[selected]?.focus();
  }, [selected]);

  // Layout in cell units so cells stay square whatever the clue lengths.
  const left = Math.max(1.4, Math.ceil(Math.max(...clues.rows.map(clueWidth)) * 2) / 2);
  const top = Math.max(
    1.4,
    Math.ceil((Math.max(...clues.cols.map((c) => Math.max(1, c.length))) * 0.62 + 0.4) * 2) / 2,
  );
  const style = {
    gridTemplateColumns: `${left}fr repeat(${size}, 1fr)`,
    gridTemplateRows: `${top}fr repeat(${size}, 1fr)`,
    aspectRatio: `${size + left} / ${size + top}`,
    "--cell": `calc(100cqi / ${size + left})`,
  } as CSSProperties;

  // Marks as they'd look after the stroke in progress.
  const shown = useMemo(() => {
    if (!stroke) return marks;
    const preview = [...marks];
    const covered = strokeCells(stroke.start, stroke.end, size);
    for (const cell of strokeTargets(game, covered, stroke.value, stroke.startMark))
      preview[cell] = stroke.value;
    return preview;
  }, [stroke, marks, size, game]);

  const cellAt = (event: PointerEvent) => {
    const element = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-cell]");
    return element && board.current?.contains(element) ? Number(element.dataset.cell) : null;
  };

  const finish = (commit: boolean) => {
    const current = active.current;
    if (!current) return;
    setStroke(null);
    if (!commit) return;
    const covered = strokeCells(current.start, current.end, size);
    const targets = strokeTargets(game, covered, current.value, current.startMark);
    if (targets.length) onPaint(targets, current.value);
  };

  const selectedRow = selected !== null ? Math.floor(selected / size) : -1;
  const selectedCol = selected !== null ? selected % size : -1;

  return (
    <div className="board-fit" style={{ "--board-ratio": (size + left) / (size + top) } as CSSProperties}>
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div className="nonogram-wrap">
          <div
            ref={board}
            className={`nonogram-board ${preparing ? "preparing" : ""} ${solved ? "solved" : ""}`}
            style={style}
            role="group"
            aria-label={`${size} by ${size} nonogram`}
            aria-busy={preparing}
            onContextMenu={(event) => event.preventDefault()}
            onPointerMove={(event) => {
              const current = active.current;
              if (!current || event.pointerId !== current.pointerId) return;
              const cell = cellAt(event);
              if (cell !== null && cell !== current.end) setStroke({ ...current, end: cell });
            }}
            onPointerUp={(event) => {
              if (event.pointerId === active.current?.pointerId) finish(true);
            }}
            onPointerCancel={() => finish(false)}
            onLostPointerCapture={() => finish(true)}
          >
            <div className="nonogram-corner" />
            {clues.cols.map((clue, c) => (
              <div
                key={`c${c}`}
                className={[
                  "nonogram-clue col",
                  lineMatches(clue, colOfGrid(marks, size, c)) ? "done" : "",
                  c === selectedCol ? "active" : "",
                  c % 5 === 4 && c < size - 1 ? "group-end" : "",
                ].join(" ")}
                style={{ gridColumn: c + 2, gridRow: 1 }}
                aria-label={`Column ${c + 1} clue: ${clue.join(" ") || "0"}`}
              >
                {(clue.length ? clue : [0]).map((n, i) => (
                  <span key={i}>{n}</span>
                ))}
              </div>
            ))}
            {clues.rows.map((clue, r) => (
              <div
                key={`r${r}`}
                className={[
                  "nonogram-clue row",
                  lineMatches(clue, rowOfGrid(marks, size, r)) ? "done" : "",
                  r === selectedRow ? "active" : "",
                  r % 5 === 4 && r < size - 1 ? "group-end" : "",
                ].join(" ")}
                style={{ gridColumn: 1, gridRow: r + 2 }}
                aria-label={`Row ${r + 1} clue: ${clue.join(" ") || "0"}`}
              >
                {(clue.length ? clue : [0]).map((n, i) => (
                  <span key={i}>{n}</span>
                ))}
              </div>
            ))}
            {shown.map((mark, cell) => {
              const r = Math.floor(cell / size);
              const c = cell % size;
              const classes = [
                "nonogram-cell",
                mark === 1 ? "filled" : mark === 2 ? "crossed" : "",
                locked.has(cell) ? "given" : "",
                cell === selected && !solved ? "selected" : "",
                (r === selectedRow || c === selectedCol) && !solved ? "related" : "",
                c % 5 === 4 && c < size - 1 ? "group-right" : "",
                r % 5 === 4 && r < size - 1 ? "group-bottom" : "",
                r === 0 ? "edge-top" : "",
                c === 0 ? "edge-left" : "",
                c === size - 1 ? "edge-right" : "",
                r === size - 1 ? "edge-bottom" : "",
              ];
              return (
                <button
                  key={cell}
                  ref={(element) => {
                    cells.current[cell] = element;
                  }}
                  type="button"
                  data-cell={cell}
                  className={classes.filter(Boolean).join(" ")}
                  style={{ gridColumn: c + 2, gridRow: r + 2 }}
                  tabIndex={cell === (selected ?? 0) ? 0 : -1}
                  aria-label={`Row ${r + 1}, column ${c + 1}: ${
                    mark === 1 ? "filled" : mark === 2 ? "crossed out" : "empty"
                  }${locked.has(cell) ? ", given" : ""}`}
                  onPointerDown={(event) => {
                    if (solved || preparing || event.button > 2) return;
                    if (event.button === 1) return;
                    onSelect(cell);
                    if (locked.has(cell)) return;
                    const as = event.button === 2 ? "cross" : mode;
                    board.current?.setPointerCapture(event.pointerId);
                    setStroke({
                      start: cell,
                      end: cell,
                      value: strokeValue(marks[cell], as),
                      startMark: marks[cell],
                      pointerId: event.pointerId,
                    });
                  }}
                  onClick={(event) => {
                    // Pointer input is handled by strokes; this is Enter/Space.
                    if (event.detail !== 0) return;
                    onSelect(cell);
                    onToggle(cell);
                  }}
                >
                  {mark === 2 && <X className="nonogram-x" aria-hidden="true" />}
                </button>
              );
            })}
            {solved && pictureSrc && (
              <img
                className="nonogram-picture"
                src={pictureSrc}
                alt={`The finished picture: ${game.pictureName ?? "your picture"}`}
                style={{ gridColumn: `2 / span ${size}`, gridRow: `2 / span ${size}` }}
              />
            )}
            {solved && (
              <div
                className="nonogram-celebration"
                style={{ gridColumn: `2 / span ${size}`, gridRow: `2 / span ${size}` }}
              >
                <CompletionCelebration />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
