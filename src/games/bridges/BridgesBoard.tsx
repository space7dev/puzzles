import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { colOf, crossingsOf, rowOf, type Link } from "./logic";
import { linkToward, placedAt } from "./state";
import type { BridgesGameState } from "../../types/bridges";

export type BridgesBoardProps = {
  game: BridgesGameState;
  links: Link[];
  selected: number | null;
  onSelect: (island: number) => void;
  /** One more bridge on a link (none → one → two → none). */
  onCycle: (link: number) => void;
};

/** A press in progress: dragging out of an island, or a tap on the water between two. */
type Press =
  | { kind: "island"; pointerId: number; island: number; x: number; y: number; link: number }
  | { kind: "water"; pointerId: number; link: number };

/** How far (in squares) a drag must go before it points somewhere. */
const DRAG = 0.45;

export function BridgesBoard({ game, links, selected, onSelect, onCycle }: BridgesBoardProps) {
  const { size: n, islands, bridges, status } = game;
  const solved = status === "solved";
  const board = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // The press lives in a ref too: pointerup and lostpointercapture both end it,
  // and the second must see that the first already did.
  const [press, setPressState] = useState<Press | null>(null);
  const pressRef = useRef<Press | null>(null);
  const setPress = (next: Press | null) => {
    pressRef.current = next;
    setPressState(next);
  };
  const placed = useMemo(() => placedAt(game, links), [game, links]);
  const cross = useMemo(() => crossingsOf(links), [links]);
  const islandAt = useMemo(() => new Map(islands.map(({ cell }, i) => [cell, i])), [islands]);
  /** The links passing over each square of water. */
  const linksOver = useMemo(() => {
    const out = new Map<number, number[]>();
    links.forEach(({ cells }, i) => cells.forEach((cell) => out.set(cell, [...(out.get(cell) ?? []), i])));
    return out;
  }, [links]);

  useEffect(() => {
    if (selected !== null && board.current?.contains(document.activeElement)) buttons.current[selected]?.focus();
  }, [selected]);

  /** Pointer position in squares from the board's top-left corner. */
  const at = (event: PointerEvent) => {
    const box = board.current!.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * n, ((event.clientY - box.top) / box.height) * n] as const;
  };
  const finish = (pointerId: number, commit: boolean) => {
    const current = pressRef.current;
    if (!current || current.pointerId !== pointerId) return;
    setPress(null);
    if (commit && current.link >= 0) onCycle(current.link);
  };
  const centre = (island: number) => {
    const cell = islands[island].cell;
    return [colOf(cell, n) + 0.5, rowOf(cell, n) + 0.5] as const;
  };
  const preview = press?.kind === "island" && press.link >= 0 ? press.link : -1;
  const blocked = preview >= 0 && bridges[preview] < 2 && cross[preview].some((other) => bridges[other] > 0);

  return (
    <div className="board-fit">
      <div className={`board-frame ${solved ? "complete" : ""}`}>
        <div
          ref={board}
          className={`bridges-board ${press?.kind === "island" ? "dragging" : ""}`}
          style={{ "--n": n } as CSSProperties}
          role="group"
          aria-label={`${n} by ${n} board with ${islands.length} islands`}
          onPointerDown={(event) => {
            if (solved || pressRef.current || (event.pointerType === "mouse" && event.button !== 0)) return;
            const [x, y] = at(event);
            const [r, c] = [Math.floor(y), Math.floor(x)];
            if (r < 0 || c < 0 || r >= n || c >= n) return;
            const cell = r * n + c;
            const island = islandAt.get(cell);
            if (island !== undefined) {
              onSelect(island);
              setPress({ kind: "island", pointerId: event.pointerId, island, x, y, link: -1 });
            } else {
              // A tap on the water changes the bridge there: a built one first,
              // else the only link passing, else the one whose line is nearer.
              const over = linksOver.get(cell) ?? [];
              const link =
                over.find((i) => bridges[i] > 0) ??
                (over.length === 1
                  ? over[0]
                  : over.find((i) => links[i].horizontal === Math.abs(y - r - 0.5) <= Math.abs(x - c - 0.5)));
              if (link === undefined) return;
              setPress({ kind: "water", pointerId: event.pointerId, link });
            }
            event.preventDefault();
            board.current?.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const press = pressRef.current;
            if (press?.kind !== "island" || press.pointerId !== event.pointerId) return;
            const [x, y] = at(event);
            const [dx, dy] = [x - press.x, y - press.y];
            let link = -1;
            if (Math.max(Math.abs(dx), Math.abs(dy)) >= DRAG)
              link =
                Math.abs(dx) >= Math.abs(dy)
                  ? linkToward(links, press.island, 0, Math.sign(dx))
                  : linkToward(links, press.island, Math.sign(dy), 0);
            if (link !== press.link) setPress({ ...press, link });
          }}
          onPointerUp={(event) => finish(event.pointerId, true)}
          onPointerCancel={(event) => finish(event.pointerId, false)}
          onLostPointerCapture={(event) => finish(event.pointerId, true)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <svg className="bridges-art" viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
            {[...Array(n * n).keys()].map((cell) =>
              islandAt.has(cell) ? null : (
                <circle key={cell} className="bridges-dot" cx={colOf(cell, n) + 0.5} cy={rowOf(cell, n) + 0.5} r={0.035} />
              ),
            )}
            {preview >= 0 && (
              <line
                className={`bridges-preview ${blocked ? "blocked" : ""}`}
                x1={centre(links[preview].a)[0]}
                y1={centre(links[preview].a)[1]}
                x2={centre(links[preview].b)[0]}
                y2={centre(links[preview].b)[1]}
              />
            )}
            {links.map((link, i) => {
              const count = bridges[i];
              if (!count) return null;
              const [x1, y1] = centre(link.a);
              const [x2, y2] = centre(link.b);
              const offsets = count === 2 ? [-0.11, 0.11] : [0];
              return (
                <g key={i} className="bridges-bridge">
                  {offsets.map((o) => (
                    <line
                      key={o}
                      x1={x1 + (link.horizontal ? 0 : o)}
                      y1={y1 + (link.horizontal ? o : 0)}
                      x2={x2 + (link.horizontal ? 0 : o)}
                      y2={y2 + (link.horizontal ? o : 0)}
                    />
                  ))}
                </g>
              );
            })}
            {islands.map(({ cell, count }, i) => (
              <g
                key={cell}
                className={[
                  "bridges-island",
                  placed[i] === count ? "done" : placed[i] > count ? "over" : "",
                  i === selected && !solved ? "selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <circle cx={colOf(cell, n) + 0.5} cy={rowOf(cell, n) + 0.5} r={0.38} />
                <text x={colOf(cell, n) + 0.5} y={rowOf(cell, n) + 0.5}>
                  {count}
                </text>
              </g>
            ))}
          </svg>
          {islands.map(({ cell, count }, i) => (
            <button
              key={cell}
              ref={(element) => {
                buttons.current[i] = element;
              }}
              type="button"
              className="bridges-hit"
              style={{ left: `${(colOf(cell, n) / n) * 100}%`, top: `${(rowOf(cell, n) / n) * 100}%` }}
              tabIndex={i === (selected ?? 0) ? 0 : -1}
              aria-label={`Island needing ${count}, row ${rowOf(cell, n) + 1}, column ${colOf(cell, n) + 1}: ${placed[i]} built`}
              onFocus={() => onSelect(i)}
            />
          ))}
          {solved && (
            <CompletionCelebration
              finish={{
                kind: "bridges",
                size: n,
                islands,
                bridges: links.flatMap(({ a, b }, i) => (bridges[i] ? [{ a, b, count: bridges[i] }] : [])),
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
