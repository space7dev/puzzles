import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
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
  /** Show big squares that pan inside the board's room. */
  zoomed: boolean;
  onZoom: (zoom: boolean) => void;
  /** Tells the game whether the squares are small enough to offer zooming. */
  onZoomable: (zoomable: boolean) => void;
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
  /** Last pointer position, so dragging towards an edge scrolls that way. */
  x: number;
  y: number;
};

/** Squares smaller than this (in px) are hard to tap, so zooming is offered. */
export const ZOOM_BELOW = 24;
/** Square size and clue unit (px) when zoomed in. */
const ZOOM_CELL = 30;
const ZOOM_CLUE = 24;
/** Dragging this close to the edge of the visible squares scrolls the board. */
const EDGE = 28;

/** Width of a clue in cell units (numbers plus gaps), for the layout. */
const clueWidth = (clue: number[]) =>
  (clue.length ? clue : [0]).reduce((w, n) => w + String(n).length * 0.3 + 0.24, 0.3);

export function NonogramBoard({
  game,
  selected,
  mode,
  preparing,
  pictureSrc,
  zoomed,
  onZoom,
  onZoomable,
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
  const room = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  // Fingers on the board, for panning with two fingers while zoomed.
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const panning = useRef(false);
  const solved = status === "solved";

  // Layout in cell units so cells stay square whatever the clue lengths.
  const left = Math.max(1.4, Math.ceil(Math.max(...clues.rows.map(clueWidth)) * 2) / 2);
  const top = Math.max(
    1.4,
    Math.ceil((Math.max(...clues.cols.map((c) => Math.max(1, c.length))) * 0.62 + 0.4) * 2) / 2,
  );
  const clueLeft = left * ZOOM_CLUE;
  const clueTop = top * ZOOM_CLUE;
  const style: CSSProperties = (
    zoomed
      ? {
          gridTemplateColumns: `${clueLeft}px repeat(${size}, ${ZOOM_CELL}px)`,
          gridTemplateRows: `${clueTop}px repeat(${size}, ${ZOOM_CELL}px)`,
          "--cell": `${ZOOM_CELL}px`,
          "--clue": `${ZOOM_CLUE}px`,
          "--clue-left": `${clueLeft}px`,
          "--clue-top": `${clueTop}px`,
        }
      : {
          gridTemplateColumns: `${left}fr repeat(${size}, 1fr)`,
          gridTemplateRows: `${top}fr repeat(${size}, 1fr)`,
          aspectRatio: `${size + left} / ${size + top}`,
          "--cell": `calc(100cqi / ${size + left})`,
          "--clue": "var(--cell)",
        }
  ) as Record<string, string>;

  // How big the squares are when the whole board fits its room.
  const [fitted, setFitted] = useState(Infinity);
  useEffect(() => {
    const element = room.current;
    if (!element) return;
    const measure = () => {
      const extra = parseFloat(getComputedStyle(element).getPropertyValue("--frame-extra")) || 18;
      const { width, height } = element.getBoundingClientRect();
      setFitted(Math.min((width - extra) / (size + left), (height - extra) / (size + top)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [size, left, top]);
  const zoomable = fitted < ZOOM_BELOW;
  useEffect(() => onZoomable(zoomable), [zoomable, onZoomable]);

  /** Scrolls the zoomed board so a square is clear of the pinned clues. */
  const keepInView = (cell: number) => {
    const wrap = scroller.current;
    const element = cells.current[cell];
    if (!wrap || !element) return;
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = element;
    if (x - clueLeft < wrap.scrollLeft) wrap.scrollLeft = x - clueLeft;
    else if (x + w > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = x + w - wrap.clientWidth;
    if (y - clueTop < wrap.scrollTop) wrap.scrollTop = y - clueTop;
    else if (y + h > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = y + h - wrap.clientHeight;
  };

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement))
      cells.current[selected]?.focus({ preventScroll: zoomed });
    // Only when the selection moves; zooming shouldn't take focus from the button.
  }, [selected]);
  useEffect(() => {
    // Not mid-stroke: the board would shift under the finger.
    if (zoomed && selected !== null && !active.current) keepInView(selected);
  }, [selected, zoomed]);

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
    let { clientX: x, clientY: y } = event;
    const wrap = scroller.current;
    if (zoomed && wrap) {
      // Past the edge of the view or over the pinned clues: the nearest visible square.
      const box = wrap.getBoundingClientRect();
      x = Math.min(Math.max(x, box.left + clueLeft + 1), box.left + wrap.clientWidth - 1);
      y = Math.min(Math.max(y, box.top + clueTop + 1), box.top + wrap.clientHeight - 1);
    }
    const element = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-cell]");
    return element && board.current?.contains(element) ? Number(element.dataset.cell) : null;
  };

  /** While zoomed, dragging towards an edge of the visible squares scrolls on. */
  const nudge = (event: PointerEvent, current: Stroke) => {
    const wrap = scroller.current;
    if (!zoomed || !wrap) return;
    const box = wrap.getBoundingClientRect();
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    const step = ZOOM_CELL / 2;
    if (dx > 0 && event.clientX > box.right - EDGE) wrap.scrollLeft += step;
    if (dx < 0 && event.clientX < box.left + clueLeft + EDGE) wrap.scrollLeft -= step;
    if (dy > 0 && event.clientY > box.bottom - EDGE) wrap.scrollTop += step;
    if (dy < 0 && event.clientY < box.top + clueTop + EDGE) wrap.scrollTop -= step;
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

  const release = (event: PointerEvent) => {
    touches.current.delete(event.pointerId);
    if (!touches.current.size) panning.current = false;
  };

  const selectedRow = selected !== null ? Math.floor(selected / size) : -1;
  const selectedCol = selected !== null ? selected % size : -1;
  // Zoomed, the clues span the whole board so they can stay pinned to its edges.
  const across = zoomed ? "1 / -1" : 1;

  return (
    <div
      ref={room}
      className={`board-fit ${zoomed ? "zoomed" : ""}`}
      style={{ "--board-ratio": (size + left) / (size + top) } as CSSProperties}
    >
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={scroller}
          className={`nonogram-wrap ${zoomed ? "zoomed" : ""}`}
          style={zoomed ? { scrollPaddingTop: clueTop, scrollPaddingLeft: clueLeft } : undefined}
        >
          <div
            ref={board}
            className={`nonogram-board ${preparing ? "preparing" : ""} ${solved ? "solved" : ""} ${
              zoomed ? "zoomed" : ""
            }`}
            style={style}
            role="group"
            aria-label={`${size} by ${size} nonogram`}
            aria-busy={preparing}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDownCapture={(event) => {
              if (event.pointerType !== "touch") return;
              // A second finger while zoomed pans instead of drawing.
              if (zoomed && touches.current.size) {
                finish(false);
                panning.current = true;
                board.current?.setPointerCapture(event.pointerId);
                event.stopPropagation();
              }
              touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            }}
            onPointerMove={(event) => {
              const point = touches.current.get(event.pointerId);
              if (point) touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
              if (panning.current) {
                const wrap = scroller.current;
                if (point && wrap) {
                  const fingers = touches.current.size;
                  wrap.scrollLeft -= (event.clientX - point.x) / fingers;
                  wrap.scrollTop -= (event.clientY - point.y) / fingers;
                }
                return;
              }
              const current = active.current;
              if (!current || event.pointerId !== current.pointerId) return;
              nudge(event, current);
              current.x = event.clientX;
              current.y = event.clientY;
              const cell = cellAt(event);
              if (cell !== null && cell !== current.end) setStroke({ ...current, end: cell });
            }}
            onPointerUp={(event) => {
              release(event);
              if (event.pointerId === active.current?.pointerId) finish(true);
            }}
            onPointerCancel={(event) => {
              release(event);
              finish(false);
            }}
            onLostPointerCapture={(event) => {
              release(event);
              finish(true);
            }}
          >
            <div className="nonogram-corner" style={{ gridColumn: across, gridRow: across }}>
              {zoomable && !solved && (
                <button
                  type="button"
                  className="nonogram-zoom"
                  aria-label="Zoom in"
                  aria-pressed={zoomed}
                  title={zoomed ? "Show the whole board" : "Zoom in"}
                  onClick={() => onZoom(!zoomed)}
                >
                  {zoomed ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />}
                </button>
              )}
            </div>
            {clues.cols.map((clue, c) => (
              <div
                key={`c${c}`}
                className={[
                  "nonogram-clue col",
                  lineMatches(clue, colOfGrid(marks, size, c)) ? "done" : "",
                  c === selectedCol ? "active" : "",
                  c % 5 === 4 && c < size - 1 ? "group-end" : "",
                ].join(" ")}
                style={{ gridColumn: c + 2, gridRow: across }}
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
                style={{ gridColumn: across, gridRow: r + 2 }}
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
                      x: event.clientX,
                      y: event.clientY,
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
                <CompletionCelebration finish={{ kind: "nonogram", size, solution: game.solution, pictureSrc }} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
