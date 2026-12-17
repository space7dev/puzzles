import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { WHITE, colOf, rowOf, sightLines } from "./logic";
import { DOT, LAMP, NONE, viewOf } from "./state";
import type { LightGameState, LightMark } from "../../types/light";

export type LightBoardProps = {
  game: LightGameState;
  selected: number | null;
  preparing: boolean;
  onSelect: (cell: number) => void;
  /** A tap: nothing → lamp → dot → nothing. */
  onCycle: (cell: number) => void;
  onMark: (cell: number, mark: LightMark) => void;
};

export function LightBoard({ game, selected, preparing, onSelect, onCycle, onMark }: LightBoardProps) {
  const { size: n, board, marks, status } = game;
  const solved = status === "solved";
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const sight = useMemo(() => sightLines(board, n), [board, n]);
  const view = useMemo(() => viewOf(game, sight), [game, sight]);
  const first = board.indexOf(WHITE);

  useEffect(() => {
    if (selected !== null && grid.current?.contains(document.activeElement)) cells.current[selected]?.focus();
  }, [selected]);

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={grid}
          className={`light-board ${preparing ? "preparing" : ""}`}
          style={{ "--n": n } as CSSProperties}
          role="group"
          aria-label={`${n} by ${n} board`}
          aria-busy={preparing}
        >
          {board.map((square, cell) => {
            const where = `Row ${rowOf(cell, n) + 1}, column ${colOf(cell, n) + 1}`;
            if (square !== WHITE)
              return (
                <div
                  key={cell}
                  className={`light-wall ${view.clues[cell]}`}
                  role="img"
                  aria-label={`${where}: wall${square >= 0 ? ` needing ${square} lamp${square === 1 ? "" : "s"} beside it` : ""}`}
                >
                  {square >= 0 ? square : null}
                </div>
              );
            const mark = marks[cell];
            const state =
              mark === LAMP ? (view.clash[cell] ? "lamp, shining on another lamp" : "lamp") : mark === DOT ? "no lamp" : "";
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                className={[
                  "light-cell",
                  view.lit[cell] ? "lit" : "",
                  mark === LAMP ? "lamp" : mark === DOT ? "dot" : "",
                  view.clash[cell] ? "clash" : "",
                  cell === selected && !solved ? "selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                tabIndex={cell === (selected ?? first) ? 0 : -1}
                aria-label={`${where}: ${[state, view.lit[cell] ? "lit" : "dark"].filter(Boolean).join(", ")}`}
                disabled={solved || preparing}
                onFocus={() => onSelect(cell)}
                onClick={() => {
                  onSelect(cell);
                  onCycle(cell);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  onSelect(cell);
                  onMark(cell, mark === DOT ? NONE : DOT);
                }}
              >
                {mark === LAMP && <span className="light-lamp" aria-hidden="true" />}
                {mark === DOT && <span className="light-dot" aria-hidden="true" />}
              </button>
            );
          })}
          {solved && (
            <CompletionCelebration
              finish={{ kind: "light", size: n, lamps: marks.flatMap((mark, cell) => (mark === LAMP ? [cell] : [])) }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
