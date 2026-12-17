import { useEffect, useMemo, useRef } from "react";
import { useLongPress } from "../../hooks/useLongPress";
import { Flag, X } from "lucide-react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { adjacentCounts } from "./logic";
import type { MinesGameState } from "../../types/mines";

export type MinesBoardProps = {
  game: MinesGameState;
  selected: number | null;
  onSelect: (cell: number) => void;
  onAct: (cell: number) => void;
  onFlag: (cell: number) => void;
};

export function MinesBoard({ game, selected, onSelect, onAct, onFlag }: MinesBoardProps) {
  const { size, mines, revealed, flagged, status, exploded } = game;
  const counts = useMemo(
    () => (mines ? adjacentCounts(mines, size) : Array(size * size).fill(0)),
    [mines, size],
  );
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const over = status === "won" || status === "lost";
  const longPress = useLongPress((cell) => {
    onSelect(cell);
    onFlag(cell);
  }, !over);

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement))
      cells.current[selected]?.focus();
  }, [selected]);

  return (
    <div className="board-fit">
      <div className={`board-frame ${status === "won" ? "complete" : ""}`}>
        <div
          ref={board}
          className={`mines-board ${status}`}
          role="group"
          aria-label="Mine field"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {revealed.map((open, cell) => {
            const isMine = Boolean(mines?.[cell]);
            const showMine = isMine && (open || status === "lost") && !flagged[cell];
            const wrongFlag = status === "lost" && flagged[cell] && !isMine;
            const count = counts[cell];
            const label = showMine
              ? "mine"
              : flagged[cell]
                ? wrongFlag
                  ? "flag, no mine here"
                  : "flagged"
                : !open
                  ? "hidden"
                  : count
                    ? `${count} mine${count === 1 ? "" : "s"} nearby`
                    : "empty";
            const classes = [
              "mines-cell",
              open || showMine ? "open" : "hidden",
              open && count ? `n${count}` : "",
              cell === exploded ? "exploded" : "",
              cell === selected && !over ? "selected" : "",
            ];
            return (
              <button
                key={cell}
                ref={(element) => {
                  cells.current[cell] = element;
                }}
                type="button"
                className={classes.filter(Boolean).join(" ")}
                tabIndex={cell === (selected ?? 0) ? 0 : -1}
                aria-label={`Row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}: ${label}`}
                onPointerDown={(event) => longPress.onPointerDown(event, cell)}
                onPointerMove={longPress.onPointerMove}
                onPointerUp={longPress.cancel}
                onPointerCancel={longPress.cancel}
                onPointerLeave={longPress.cancel}
                onClick={() => {
                  if (longPress.consumeClick()) return;
                  onSelect(cell);
                  onAct(cell);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  onSelect(cell);
                  onFlag(cell);
                }}
              >
                {showMine ? (
                  <span className="mine-dot" aria-hidden="true" />
                ) : flagged[cell] ? (
                  <>
                    <Flag size="55%" aria-hidden="true" />
                    {wrongFlag && <X className="wrong-flag" size="80%" aria-hidden="true" />}
                  </>
                ) : open && count ? (
                  count
                ) : null}
              </button>
            );
          })}
          {status === "won" && (
            <CompletionCelebration
              finish={{ kind: "mines", size, mines: (mines ?? []).flatMap((mine, cell) => (mine ? [cell] : [])) }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
