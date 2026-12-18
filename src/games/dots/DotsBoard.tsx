import { useEffect, useMemo, useRef, type CSSProperties, type PointerEvent } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { colOf, rowOf } from "./logic";
import { dotsOf, isLinked } from "./state";
import type { Stroke } from "./state";
import type { DotsGameState } from "../../types/dots";

/** Names for screen readers, matching the --pair-N colours in dots.css. */
export const PAIR_COLOURS = [
  "red",
  "blue",
  "green",
  "yellow",
  "purple",
  "orange",
  "teal",
  "pink",
  "brown",
  "slate",
  "lime",
];
export const pairColour = (pair: number) => `var(--pair-${pair % PAIR_COLOURS.length})`;

export type DotsBoardProps = {
  game: DotsGameState;
  /** The lines to show (the saved ones, with any line being drawn). */
  paths: number[][];
  stroke: Stroke | null;
  selected: number | null;
  preparing: boolean;
  onSelect: (cell: number) => void;
  onBegin: (cell: number) => boolean;
  onExtend: (cell: number) => void;
  onEnd: () => void;
};

const centre = (cell: number, n: number) => `${colOf(cell, n) + 0.5},${rowOf(cell, n) + 0.5}`;

export function DotsBoard({ game, paths, stroke, selected, preparing, onSelect, onBegin, onExtend, onEnd }: DotsBoardProps) {
  const { size: n, pairs, status } = game;
  const solved = status === "solved";
  const board = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const pointer = useRef<number | null>(null);
  const dots = useMemo(() => dotsOf(game), [game]);
  const owners = useMemo(() => {
    const out = [...dots];
    paths.forEach((path, pair) => path.forEach((cell) => (out[cell] = pair)));
    return out;
  }, [dots, paths]);
  const linked = useMemo(() => paths.map((path, pair) => isLinked(game, pair, path)), [game, paths]);

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement)) cells.current[selected]?.focus();
  }, [selected]);

  const cellAt = (event: PointerEvent) => {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-cell]");
    return element && board.current?.contains(element) ? Number(element.dataset.cell) : null;
  };
  const finish = (id: number) => {
    if (pointer.current !== id) return;
    pointer.current = null;
    onEnd();
  };
  const drawingEnd = stroke ? stroke.path[stroke.path.length - 1] : null;

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className={`dots-board ${preparing ? "preparing" : ""} ${stroke ? "drawing" : ""}`}
          style={{ "--n": n } as CSSProperties}
          role="group"
          aria-label={`${n} by ${n} board with ${pairs.length} pairs of dots`}
          aria-busy={preparing}
          onPointerDown={(event) => {
            if (solved || preparing || pointer.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
            const cell = cellAt(event);
            if (cell === null) return;
            onSelect(cell);
            if (!onBegin(cell)) return;
            event.preventDefault();
            board.current?.setPointerCapture(event.pointerId);
            pointer.current = event.pointerId;
          }}
          onPointerMove={(event) => {
            if (pointer.current !== event.pointerId) return;
            const cell = cellAt(event);
            if (cell !== null) onExtend(cell);
          }}
          onPointerUp={(event) => finish(event.pointerId)}
          onPointerCancel={(event) => finish(event.pointerId)}
          onLostPointerCapture={(event) => finish(event.pointerId)}
          onContextMenu={(event) => event.preventDefault()}
        >
          {owners.map((owner, cell) => {
            const row = rowOf(cell, n);
            const col = colOf(cell, n);
            const dot = dots[cell];
            const label =
              dot >= 0
                ? `dot ${dot + 1}, ${PAIR_COLOURS[dot % PAIR_COLOURS.length]}${linked[dot] ? ", linked" : ""}`
                : owner >= 0
                  ? `line ${owner + 1}, ${PAIR_COLOURS[owner % PAIR_COLOURS.length]}`
                  : "empty";
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                data-cell={cell}
                className={[
                  "dots-cell",
                  owner >= 0 && linked[owner] ? "linked" : "",
                  cell === selected && !solved ? "selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={owner >= 0 ? ({ "--pair": pairColour(owner) } as CSSProperties) : undefined}
                tabIndex={cell === (selected ?? 0) ? 0 : -1}
                aria-label={`Row ${row + 1}, column ${col + 1}: ${label}`}
                onFocus={() => onSelect(cell)}
              />
            );
          })}
          <svg className="dots-lines" viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
            {paths.map((path, pair) =>
              path.length > 1 ? (
                <polyline
                  key={pair}
                  className={linked[pair] ? "dots-line linked" : "dots-line"}
                  points={path.map((cell) => centre(cell, n)).join(" ")}
                  style={{ stroke: pairColour(pair) }}
                />
              ) : null,
            )}
            {drawingEnd !== null && (
              <circle
                className="dots-pen"
                cx={colOf(drawingEnd, n) + 0.5}
                cy={rowOf(drawingEnd, n) + 0.5}
                r={0.46}
                style={{ fill: pairColour(stroke!.pair) }}
              />
            )}
            {pairs.map(([a, b], pair) =>
              [a, b].map((cell) => (
                <g key={cell} className={linked[pair] ? "dots-dot linked" : "dots-dot"}>
                  <circle
                    cx={colOf(cell, n) + 0.5}
                    cy={rowOf(cell, n) + 0.5}
                    r={0.34}
                    style={{ fill: pairColour(pair) }}
                  />
                  <text x={colOf(cell, n) + 0.5} y={rowOf(cell, n) + 0.5}>
                    {pair + 1}
                  </text>
                </g>
              )),
            )}
          </svg>
          {solved && <CompletionCelebration finish={{ kind: "dots", size: n, paths }} />}
        </div>
      </div>
    </div>
  );
}
