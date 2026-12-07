import {
  Eye,
  Maximize2,
  MousePointer2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Undo2,
} from "lucide-react";
import { PuzzleBoard } from "./PuzzleBoard";
import { CompletionActions } from "./CompletionActions";
import { formatTime } from "../../lib/format";
import type { PuzzleStageProps } from "../../types/components";
export function PuzzleStage({
  image,
  size,
  numbers,
  preview,
  setPreview,
  puzzle,
  shuffle,
  onNext,
  daily = false,
}: PuzzleStageProps) {
  return (
    <section className="play-panel">
      <div className="puzzle-heading">
        <div>
          <div className="eyebrow">
            {daily ? "TODAY'S PUZZLE" : "YOUR NEXT LITTLE ESCAPE"}
          </div>
          <h2>{image.name}</h2>
          <p>{image.location}</p>
        </div>
        <span className={`status-pill ${puzzle.status}`}>
          <span />
          {puzzle.status === "ready"
            ? "Ready when you are"
            : puzzle.status === "solved"
              ? "Picture perfect!"
              : "Puzzle in progress"}
        </span>
      </div>
      <div className="game-area">
        <div className="board-column">
          <PuzzleBoard
            image={image}
            size={size}
            tiles={puzzle.tiles}
            status={puzzle.status}
            numbers={numbers}
            preview={preview}
            onMove={puzzle.move}
          />
          <div className="board-toolbar">
            <button
              className={preview ? "pressed" : ""}
              aria-pressed={preview}
              onClick={() => setPreview(!preview)}
            >
              <Eye size={16} />
              {preview ? "Back to puzzle" : "Peek at picture"}
            </button>
            <span>
              {size} × {size}
              <span className="dot-separator">·</span>
              {size * size - 1} pieces
            </span>
            <button
              aria-label="Toggle fullscreen"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else
                  void document.documentElement
                    .requestFullscreen()
                    .catch(() => {});
              }}
            >
              <Maximize2 size={16} />
            </button>
          </div>
        </div>
        <div className="stats">
          <div className="stat">
            <MousePointer2 size={18} />
            <strong>{puzzle.moves.toString().padStart(2, "0")}</strong>
            <span>MOVES</span>
          </div>
          <div className="stat">
            <Timer size={18} />
            <strong>{formatTime(puzzle.elapsed)}</strong>
            <span>TIME</span>
          </div>
          <div className="stat-buttons">
            <button
              disabled={!puzzle.history.length || puzzle.status !== "playing"}
              onClick={puzzle.undo}
              title="Undo last move"
            >
              <Undo2 size={18} />
              <span>Undo</span>
            </button>
            <button
              onClick={shuffle}
              title={daily ? "Start today's shuffle again" : "Restart with a new shuffle"}
            >
              <RotateCcw size={17} />
              <span>Restart</span>
            </button>
          </div>
        </div>
      </div>
      <div className="play-hint" aria-live="polite">
        {puzzle.status === "solved" ? (
          <>
            <Sparkles size={16} />
            <span>
              You did it! {puzzle.moves} moves, one lovely picture.
              {daily ? " See you tomorrow!" : " Ready for another?"}
            </span>
          </>
        ) : (
          <>
            <MousePointer2 size={16} />
            <span>
              {puzzle.status === "ready"
                ? daily
                  ? "Press “Start today's puzzle” when you're ready."
                  : "Hit “Shuffle & play” to give this picture a little rearranging."
                : "Click a tile next to the empty space to slide it into place."}
            </span>
          </>
        )}
      </div>
      {/* Phones keep the settings in a sheet, so the start button is here too. */}
      {puzzle.status === "ready" && (
        <button className="primary-button stage-start" onClick={shuffle}>
          <Shuffle size={18} />
          {daily ? "Start today's puzzle" : "Shuffle & play"}
        </button>
      )}
      {puzzle.status === "solved" && !daily && (
        <CompletionActions onNext={onNext} onReplay={shuffle} />
      )}
    </section>
  );
}
