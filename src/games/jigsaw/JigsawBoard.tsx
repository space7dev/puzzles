import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { colOf, cutEdges, piecePath, positionOf, rowOf, type Layout } from "./logic";
import { groupOf } from "./state";
import type { JigsawGameState } from "../../types/jigsaw";

export type JigsawBoardProps = {
  game: JigsawGameState;
  layout: Layout;
  src: string;
  guide: boolean;
  selected: number | null;
  onSelect: (index: number) => void;
  onDrop: (index: number, x: number, y: number) => void;
};

/**
 * A drag in progress: the piece held, the pieces fitted to it (which move
 * with it), where the held piece is now, and where it was grabbed.
 */
type Drag = { index: number; members: number[]; pointerId: number; x: number; y: number; dx: number; dy: number };

/**
 * The board, the tray and the pieces, as one SVG measured in piece widths.
 * Each piece shows the picture through a clip path in its own shape.
 */
export function JigsawBoard({ game, layout, src, guide, selected, onSelect, onDrop }: JigsawBoardProps) {
  const { size: n, seed, pieces, order, status } = game;
  const solved = status === "solved";
  const id = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const paths = useMemo(() => {
    const edges = cutEdges(n, seed);
    return pieces.map((_, i) => piecePath(n, edges, rowOf(i, n), colOf(i, n)));
    // The shapes depend only on the size and seed.
  }, [n, seed]);
  const { board, tray, view } = layout;
  // When the tray moves (the screen got wider or narrower), pieces jump to
  // their new spots instead of sliding across the board.
  const shownWide = useRef(layout.wide);
  const relayout = shownWide.current !== layout.wide;
  useEffect(() => {
    shownWide.current = layout.wide;
  }, [layout.wide]);

  const toUnits = (event: PointerEvent) => {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [point.x, point.y] as const;
  };
  const finish = (pointerId: number, commit: boolean) => {
    if (!drag || drag.pointerId !== pointerId) return;
    setDrag(null);
    if (commit) onDrop(drag.index, drag.x, drag.y);
  };

  const placed = pieces.flatMap((piece, i) => (piece.placed ? [i] : []));
  const held = new Set(drag?.members ?? []);
  const loose = order.filter((i) => !pieces[i].placed && !held.has(i));
  // Pieces fitted together: drawn with softer seams between them.
  const joined = useMemo(() => {
    const sizes = new Map<number, number>();
    pieces.forEach((piece, i) => !piece.placed && sizes.set(game.groups[i], (sizes.get(game.groups[i]) ?? 0) + 1));
    return pieces.map((piece, i) => !piece.placed && (sizes.get(game.groups[i]) ?? 0) > 1);
  }, [pieces, game.groups]);

  const renderPiece = (i: number) => {
    const [x, y] = drag && held.has(i)
      ? [pieces[i].x + drag.x - pieces[drag.index].x, pieces[i].y + drag.y - pieces[drag.index].y]
      : positionOf(pieces[i], i, n);
    return (
      <g
        key={i}
        data-piece={i}
        className={[
          "jigsaw-piece",
          pieces[i].placed ? "placed" : "loose",
          joined[i] ? "joined" : "",
          held.has(i) ? "dragging" : "",
          selected === i ? "selected" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={{ transform: `translate(${x}px, ${y}px)` }}
        onPointerDown={(event) => {
          if (solved || pieces[i].placed || drag || (event.pointerType === "mouse" && event.button !== 0)) return;
          const at = toUnits(event);
          if (!at) return;
          event.preventDefault();
          svg.current?.setPointerCapture(event.pointerId);
          onSelect(i);
          setDrag({ index: i, members: groupOf(game, i), pointerId: event.pointerId, x, y, dx: at[0] - x, dy: at[1] - y });
        }}
      >
        <g clipPath={`url(#${id}-clip-${i})`}>
          <use href={`#${id}-picture`} transform={`translate(${-colOf(i, n)} ${-rowOf(i, n)})`} />
        </g>
        <path className="jigsaw-outline" d={paths[i]} />
      </g>
    );
  };

  return (
    <div className="board-fit" style={{ "--board-ratio": view.w / view.h } as CSSProperties}>
      <div className={`board-frame jigsaw-frame ${solved ? "complete" : ""}`}>
        <svg
          ref={svg}
          className={`jigsaw-surface ${layout.wide ? "wide" : "tall"} ${relayout ? "relayout" : ""}`}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          role="img"
          aria-label={`Jigsaw of ${game.pictureName}: ${n * n} pieces, ${placed.length} placed`}
          onPointerMove={(event) => {
            if (!drag || drag.pointerId !== event.pointerId) return;
            const at = toUnits(event);
            if (!at) return;
            // Keep the whole group within the play area.
            const moveX = at[0] - drag.dx - pieces[drag.index].x;
            const moveY = at[1] - drag.dy - pieces[drag.index].y;
            const xs = drag.members.map((m) => pieces[m].x + moveX);
            const ys = drag.members.map((m) => pieces[m].y + moveY);
            const fitX = Math.max(view.x - Math.min(...xs), Math.min(0, view.x + view.w - 1 - Math.max(...xs)));
            const fitY = Math.max(view.y - Math.min(...ys), Math.min(0, view.y + view.h - 1 - Math.max(...ys)));
            setDrag({ ...drag, x: pieces[drag.index].x + moveX + fitX, y: pieces[drag.index].y + moveY + fitY });
          }}
          onPointerUp={(event) => finish(event.pointerId, true)}
          onPointerCancel={(event) => finish(event.pointerId, true)}
          onLostPointerCapture={(event) => finish(event.pointerId, true)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <defs>
            <image
              id={`${id}-picture`}
              href={src}
              width={n}
              height={n}
              preserveAspectRatio="xMidYMid slice"
            />
            {paths.map((d, i) => (
              <clipPath key={i} id={`${id}-clip-${i}`}>
                <path d={d} />
              </clipPath>
            ))}
          </defs>
          <rect className="jigsaw-tray" x={tray.x - 0.15} y={tray.y - 0.15} width={tray.w + 0.3} height={tray.h + 0.3} rx={0.25} />
          <rect className="jigsaw-board" x={board.x} y={board.y} width={board.w} height={board.h} rx={0.06} />
          {guide && !solved && <use className="jigsaw-guide" href={`#${id}-picture`} />}
          {placed.map(renderPiece)}
          {loose.map(renderPiece)}
          {drag && order.filter((i) => held.has(i)).map(renderPiece)}
          {solved && <use className="jigsaw-finished" href={`#${id}-picture`} />}
        </svg>
        {solved && <CompletionCelebration finish={{ kind: "jigsaw", size: n, src, paths }} />}
      </div>
    </div>
  );
}
