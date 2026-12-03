import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { colOf, cutEdges, piecePath, positionOf, rowOf, type Layout } from "./logic";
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

type Drag = { index: number; pointerId: number; x: number; y: number; dx: number; dy: number };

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
  const loose = order.filter((i) => !pieces[i].placed && i !== drag?.index);

  const renderPiece = (i: number) => {
    const [x, y] = drag?.index === i ? [drag.x, drag.y] : positionOf(pieces[i], i, n);
    return (
      <g
        key={i}
        data-piece={i}
        className={[
          "jigsaw-piece",
          pieces[i].placed ? "placed" : "loose",
          drag?.index === i ? "dragging" : "",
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
          setDrag({ index: i, pointerId: event.pointerId, x, y, dx: at[0] - x, dy: at[1] - y });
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
          // Keep the piece within the play area.
          const x = Math.min(view.x + view.w - 1, Math.max(view.x, at[0] - drag.dx));
          const y = Math.min(view.y + view.h - 1, Math.max(view.y, at[1] - drag.dy));
          setDrag({ ...drag, x, y });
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
        {drag && renderPiece(drag.index)}
        {solved && <use className="jigsaw-finished" href={`#${id}-picture`} />}
      </svg>
      {solved && <CompletionCelebration />}
    </div>
  );
}
