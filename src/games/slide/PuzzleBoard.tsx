import { MoveUpRight } from "lucide-react";
import { CompletionCelebration } from "../../components/CompletionCelebration";
import { neighbors } from "./puzzle";
import { useTileSwipe } from "./useTileSwipe";
import type { PuzzleBoardProps } from "../../types/components";
export function PuzzleBoard({
  image,
  size,
  tiles,
  status,
  numbers,
  preview,
  onMove,
}: PuzzleBoardProps) {
  const valid = neighbors(tiles.indexOf(0), size);
  const swipe = useTileSwipe(
    tiles,
    size,
    status === "playing" && !preview,
    onMove,
  );
  return (
    <div className="board-fit">
      <div className={`board-frame ${status === "solved" ? "complete" : ""}`}>
        <div className="board" aria-label={`${size} by ${size} sliding puzzle`}>
          {tiles.map(
            (tile, position) =>
              tile !== 0 && (
                <button
                  key={tile}
                  type="button"
                  className={`tile ${valid.includes(position) && status === "playing" ? "movable" : ""}`}
                  aria-label={`Move tile ${tile}`}
                  aria-disabled={
                    status !== "playing" || !valid.includes(position)
                  }
                  onClick={() => swipe.onClick(position)}
                  onPointerDown={(event) => swipe.onPointerDown(event, position)}
                  onPointerUp={swipe.onPointerUp}
                  onPointerCancel={swipe.onPointerCancel}
                  style={{
                    width: `${100 / size}%`,
                    height: `${100 / size}%`,
                    left: `${((position % size) * 100) / size}%`,
                    top: `${(Math.floor(position / size) * 100) / size}%`,
                    backgroundImage: `url("${image.src}")`,
                    backgroundSize: `${size * 100}% ${size * 100}%`,
                    backgroundPosition: `${(((tile - 1) % size) * 100) / (size - 1)}% ${(Math.floor((tile - 1) / size) * 100) / (size - 1)}%`,
                  }}
                >
                  {numbers && <span className="tile-number">{tile}</span>}
                </button>
              ),
          )}
          <div
            className="gap"
            style={{
              width: `${100 / size}%`,
              height: `${100 / size}%`,
              left: `${((tiles.indexOf(0) % size) * 100) / size}%`,
              top: `${(Math.floor(tiles.indexOf(0) / size) * 100) / size}%`,
            }}
          >
            <MoveUpRight size={24} />
          </div>
          <img
            className={`whole-picture ${preview || status === "solved" ? "visible" : ""} ${status === "solved" ? "solved-reveal" : ""}`}
            src={image.src}
            alt={`Complete ${image.name} reference`}
          />
          {status === "solved" && <CompletionCelebration finish={{ kind: "slide", size, src: image.src }} />}
        </div>
      </div>
    </div>
  );
}
