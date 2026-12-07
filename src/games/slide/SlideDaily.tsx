import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Shuffle } from "lucide-react";
import { DailyPanel } from "../../components/DailyPanel";
import { PlayPreferences } from "../../components/PlayPreferences";
import { PuzzleStage } from "./PuzzleStage";
import { usePuzzle } from "./usePuzzle";
import { SLIDE_DAILY, SLIDE_SAVE_KEY, slideVariant } from "./storage";
import { starterImages } from "../../data/images";
import { useAutosave } from "../../hooks/useAutosave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { saveRecord } from "../../lib/storage";
import type { PuzzleState } from "../../types/puzzle";
import type { SlidePuzzleProps } from "../../types/session";

const save = (value: unknown) => saveRecord(SLIDE_SAVE_KEY, value);

/**
 * Today's sliding puzzle: one of the sample pictures (not your crops, so it's
 * the same for everyone), 4×4, with a shuffle seeded by the date.
 */
export function SlideDaily({
  saved,
  storageAvailable,
  keyboardBlocked,
}: SlidePuzzleProps) {
  const [today] = useState(todayKey);
  const seed = dailySeed("slide", today);
  const image = starterImages[seed % starterImages.length];
  const { size, difficulty } = SLIDE_DAILY;
  const [numbers, setNumbers] = useState(saved.game?.numbers ?? false);
  const [sound, setSound] = useState(saved.game?.sound ?? false);
  const [preview, setPreview] = useState(false);
  const [initial] = useState(() => dailyFor(saved.daily, today));
  const puzzle = usePuzzle(
    size,
    image.id,
    preview || keyboardBlocked,
    difficulty,
    initial,
  );
  usePuzzleSound(sound, puzzle);
  const solved = puzzle.status === "solved";
  useRecordSolve(
    solveOf("slide", solved, {
      seed,
      daily: today,
      time: puzzle.elapsed,
      assisted: false,
      variant: slideVariant(size, difficulty),
    }),
  );

  const state = useMemo<PuzzleState>(
    () => ({
      tiles: puzzle.tiles,
      moves: puzzle.moves,
      elapsed: puzzle.elapsed,
      status: puzzle.status,
      history: puzzle.history,
      seed,
    }),
    [puzzle.tiles, puzzle.moves, puzzle.elapsed, puzzle.status, puzzle.history, seed],
  );
  // Free play's save is kept as it is; sound and tile numbers are shared.
  const record = useMemo(() => {
    const raw = saved.raw;
    const base = typeof raw === "object" && raw !== null ? raw : {};
    return { ...base, numbers, sound, daily: { date: today, game: state } };
  }, [saved.raw, numbers, sound, today, state]);
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const start = () => {
    setPreview(false);
    puzzle.shuffle(seed);
  };

  return (
    <div className="workspace slide-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Today's picture</h2>
            <span>01</span>
          </div>
          <DailyPanel
            game="slide"
            date={today}
            details={`${size}×${size} · Medium`}
            solved={solved}
          />
          <div className="number-setting">
            <div>
              <strong>Tile numbers</strong>
              <p>A little help finding your way</p>
            </div>
            <button
              className={`switch ${numbers ? "on" : ""}`}
              role="switch"
              aria-checked={numbers}
              aria-label="Tile numbers"
              onClick={() => setNumbers(!numbers)}
            >
              <span />
            </button>
          </div>
          <PlayPreferences
            fixed
            difficulty={difficulty}
            onDifficulty={() => {}}
            sound={sound}
            onSound={setSound}
          />
        </section>
        {puzzle.status === "ready" && (
          <button className="primary-button" onClick={start}>
            <Shuffle size={18} />
            Start today's puzzle
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> The same shuffle for everyone today.
        </p>
        <p className="save-note" role="status">
          {saveFailed
            ? "Saving unavailable. Keep this tab open to keep your progress."
            : "Progress saved on this device."}
        </p>
      </aside>
      <PuzzleStage
        image={image}
        size={size}
        numbers={numbers}
        preview={preview}
        setPreview={setPreview}
        puzzle={puzzle}
        shuffle={start}
        onNext={() => {}}
        daily
      />
    </div>
  );
}
