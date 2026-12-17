import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import type { GardenGameState } from "../../types/garden";

export type GardenBoardProps = {
  game: GardenGameState;
  selected: number | null;
  conflicts: Set<number>;
  blocked: Set<number>;
  preparing: boolean;
  onTap: (cell: number) => void;
  /** A drag across cells: cross them all out. */
  onStroke: (cells: number[]) => void;
};

/** Bed colours come from CSS (--bed-0 … --bed-7), so dark mode can soften them. */
const bedColor = (bed: number) => `var(--bed-${bed % 8})`;

/** An original five-petal flower. */
export function Flower() {
  return (
    <svg className="garden-flower" viewBox="0 0 24 24" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx="12" cy="6.6" rx="3.6" ry="5" transform={`rotate(${angle} 12 12)`} />
      ))}
      <circle className="garden-flower-heart" cx="12" cy="12" r="3.1" />
    </svg>
  );
}

type Drag = { start: number; cells: number[]; pointerId: number; moved: boolean };

export function GardenBoard({ game, selected, conflicts, blocked, preparing, onTap, onStroke }: GardenBoardProps) {
  const { size, beds, marks, status } = game;
  const solved = status === "solved";
  const board = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Set<number> | null>(null);

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement)) cells.current[selected]?.focus();
  }, [selected]);

  const cellAt = (event: PointerEvent) => {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-cell]");
    return element && board.current?.contains(element) ? Number(element.dataset.cell) : null;
  };
  const endDrag = (commit: boolean) => {
    const current = drag.current;
    drag.current = null;
    setPreview(null);
    if (!current || !commit) return;
    if (current.moved) onStroke(current.cells);
    else onTap(current.start);
  };

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className={`garden-board ${preparing ? "preparing" : ""}`}
          style={{ "--n": size } as CSSProperties}
          role="group"
          aria-label={`${size} by ${size} garden`}
          aria-busy={preparing}
          onPointerMove={(event) => {
            const current = drag.current;
            if (!current || event.pointerId !== current.pointerId) return;
            const cell = cellAt(event);
            if (cell === null || current.cells.includes(cell)) return;
            current.cells.push(cell);
            current.moved = true;
            setPreview(new Set(current.cells));
          }}
          onPointerUp={(event) => {
            if (event.pointerId === drag.current?.pointerId) endDrag(true);
          }}
          onPointerCancel={() => endDrag(false)}
          onLostPointerCapture={() => endDrag(true)}
        >
          {marks.map((mark, cell) => {
            const row = Math.floor(cell / size);
            const col = cell % size;
            const bed = beds[cell];
            const crossing = preview?.has(cell) && mark === 0;
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                data-cell={cell}
                className={[
                  "garden-cell",
                  mark === 2 ? "flower" : mark === 1 || crossing ? "crossed" : "",
                  crossing ? "preview" : "",
                  cell === selected && !solved ? "selected" : "",
                  conflicts.has(cell) ? "conflict" : "",
                  mark === 0 && blocked.has(cell) ? "blocked" : "",
                  col < size - 1 && beds[cell + 1] !== bed ? "edge-right" : "",
                  row < size - 1 && beds[cell + size] !== bed ? "edge-bottom" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ background: bedColor(bed) }}
                tabIndex={cell === (selected ?? 0) ? 0 : -1}
                aria-label={`Row ${row + 1}, column ${col + 1}, bed ${bed + 1}: ${
                  mark === 2 ? "flower" : mark === 1 ? "crossed out" : "empty"
                }${conflicts.has(cell) ? ", breaks a rule" : ""}`}
                onPointerDown={(event) => {
                  if (solved || preparing || event.button !== 0) return;
                  board.current?.setPointerCapture(event.pointerId);
                  drag.current = { start: cell, cells: [cell], pointerId: event.pointerId, moved: false };
                }}
                onClick={(event) => {
                  // Pointer input is handled above; this is Enter/Space.
                  if (event.detail === 0 && !solved) onTap(cell);
                }}
              >
                {mark === 2 ? <Flower /> : mark === 1 || crossing ? <span className="garden-cross" aria-hidden="true" /> : null}
              </button>
            );
          })}
          {solved && <CompletionCelebration finish={{ kind: "garden", size, flowers: game.solution }} />}
        </div>
      </div>
    </div>
  );
}
