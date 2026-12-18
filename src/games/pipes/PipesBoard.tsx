import { useEffect, useRef } from "react";
import { Lock } from "lucide-react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { useLongPress } from "../../hooks/useLongPress";
import { DOWN, LEFT, RIGHT, UP, rotateMask } from "./logic";
import type { PipesGameState } from "../../types/pipes";

export type PipesBoardProps = {
  game: PipesGameState;
  reached: Set<number>;
  selected: number | null;
  onSelect: (cell: number) => void;
  onTurn: (cell: number, by?: number) => void;
  onLock: (cell: number) => void;
};

const ARMS: [number, string][] = [
  [UP, "M50 50 V-2"],
  [RIGHT, "M50 50 H102"],
  [DOWN, "M50 50 V102"],
  [LEFT, "M50 50 H-2"],
];
const DIRECTION_NAMES: [number, string][] = [[UP, "up"], [RIGHT, "right"], [DOWN, "down"], [LEFT, "left"]];

/** One tile drawn in its solution orientation; CSS rotates it. */
function PipeShape({ mask, source }: { mask: number; source: boolean }) {
  const ends = ARMS.filter(([bit]) => mask & bit).length;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {ARMS.filter(([bit]) => mask & bit).map(([bit, d]) => (
        <path key={bit} d={d} className="pipe" />
      ))}
      <circle cx="50" cy="50" r="11" className="pipe-joint" />
      {source ? (
        <>
          <circle cx="50" cy="50" r="25" className="pipe-source" />
          <circle cx="50" cy="50" r="10" className="pipe-source-core" />
        </>
      ) : ends === 1 ? (
        <circle cx="50" cy="50" r="19" className="pipe-end" />
      ) : null}
    </svg>
  );
}

export function PipesBoard({ game, reached, selected, onSelect, onTurn, onLock }: PipesBoardProps) {
  const { size, pipes, rotations, locked, source, status } = game;
  const solved = status === "solved";
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const board = useRef<HTMLDivElement>(null);
  // Visual rotation keeps counting past 360° so tiles always spin the short way.
  const visual = useRef<number[]>([...rotations]);
  const last = useRef<number[]>([...rotations]);
  rotations.forEach((r, cell) => {
    const delta = (r - last.current[cell] + 4) % 4;
    if (delta) visual.current[cell] += delta === 3 ? -1 : delta;
    last.current[cell] = r;
  });
  const longPress = useLongPress((cell) => {
    onSelect(cell);
    onLock(cell);
  }, !solved);

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement))
      cells.current[selected]?.focus();
  }, [selected]);

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className={`pipes-board ${solved ? "solved" : ""}`}
          role="group"
          aria-label={`${size} by ${size} pipe network`}
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {pipes.map((mask, cell) => {
            const wet = reached.has(cell);
            const open = DIRECTION_NAMES.filter(([bit]) => rotateMask(mask, rotations[cell]) & bit)
              .map(([, name]) => name)
              .join(", ");
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                className={[
                  "pipes-cell",
                  wet ? "wet" : "",
                  locked[cell] ? "locked" : "",
                  cell === source ? "source" : "",
                  cell === selected && !solved ? "selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                tabIndex={cell === (selected ?? 0) ? 0 : -1}
                aria-label={`Row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}: ${
                  cell === source ? "source, " : ""
                }opens ${open}${wet ? ", has water" : ""}${locked[cell] ? ", locked" : ""}`}
                onPointerDown={(event) => longPress.onPointerDown(event, cell)}
                onPointerMove={longPress.onPointerMove}
                onPointerUp={longPress.cancel}
                onPointerCancel={longPress.cancel}
                onPointerLeave={longPress.cancel}
                onClick={() => {
                  if (longPress.consumeClick()) return;
                  onSelect(cell);
                  onTurn(cell);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  onSelect(cell);
                  onLock(cell);
                }}
              >
                <span className="pipe-spin" style={{ transform: `rotate(${visual.current[cell] * 90}deg)` }}>
                  <PipeShape mask={mask} source={cell === source} />
                </span>
                {locked[cell] && !solved && <Lock className="pipe-lock" aria-hidden="true" />}
              </button>
            );
          })}
          {solved && (
            <CompletionCelebration
              finish={{ kind: "pipes", size, open: pipes.map((mask, cell) => rotateMask(mask, rotations[cell])), source }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
