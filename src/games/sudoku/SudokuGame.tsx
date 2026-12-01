import { useCallback, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Grid3X3,
  MousePointer2,
  RotateCcw,
  Sparkles,
  Timer,
} from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { loadRecord, saveRecord } from "../../lib/storage";
import { formatTime } from "../../lib/format";
import { conflicts as findConflicts } from "./logic";
import { digitCounts, newGame, valuesOf } from "./state";
import {
  defaultSudokuSettings,
  parseSavedSudoku,
  SUDOKU_SAVE_KEY,
} from "./storage";
import { sudokuDifficulties } from "./difficulties";
import { useSudoku } from "./useSudoku";
import { SudokuBoard } from "./SudokuBoard";
import { NumberPad } from "../../components/NumberPad";
import type { GameProps } from "../../types/game";
import type { SavedSudoku, SudokuSettings } from "../../types/sudoku";
import "../../styles/sudoku.css";

const loadSudoku = async () =>
  parseSavedSudoku(await loadRecord(SUDOKU_SAVE_KEY));
const fallbackSave = (): SavedSudoku => ({
  version: 1,
  settings: { ...defaultSudokuSettings },
});
const save = (value: SavedSudoku) => saveRecord(SUDOKU_SAVE_KEY, value);
const EMPTY = Array(81).fill(0);
const DAILY_LEVEL = "medium";

export default function SudokuGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(loadSudoku, fallbackSave);
  return loaded ? (
    <SudokuPlay
      saved={loaded.value}
      storageAvailable={loaded.available}
      keyboardBlocked={keyboardBlocked}
      daily={daily}
    />
  ) : (
    <div className="game-loading" role="status">
      Getting your puzzle ready…
    </div>
  );
}

function SudokuPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedSudoku;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<SudokuSettings>(saved.settings);
  const update = (patch: Partial<SudokuSettings>) =>
    setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily
      ? (dailyFor(saved.daily, today) ??
        newGame(DAILY_LEVEL, dailySeed("sudoku", today)))
      : saved.game,
  );
  const sudoku = useSudoku(initial, settings.difficulty, keyboardBlocked);
  const { game, preparing } = sudoku;

  usePuzzleSound(settings.sound, {
    moves: game?.moves ?? 0,
    status: game?.status === "solved" ? "solved" : "playing",
  });

  const record = useMemo<SavedSudoku>(
    () =>
      daily
        ? {
            version: 1,
            settings,
            game: saved.game,
            daily: game && { date: today, game },
          }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(
    record,
    useCallback(save, []),
    storageAvailable,
  );

  const values = useMemo(() => (game ? valuesOf(game) : EMPTY), [game]);
  const conflicts = useMemo(
    () => (settings.showConflicts ? findConflicts(values) : new Set<number>()),
    [values, settings.showConflicts],
  );
  const counts = useMemo(() => digitCounts(values), [values]);
  const solved = game?.status === "solved";
  useRecordSolve(
    game &&
      solveOf("sudoku", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: difficultyVariant(game.difficulty),
      }),
  );
  const left = counts[0];
  const level =
    sudokuDifficulties.find((option) => option.value === game?.difficulty)
      ?.label ?? "";

  return (
    <div className="workspace sudoku-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your puzzle</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Every puzzle has exactly one solution, and you can always reach it
            by logic alone.
          </p>
          {daily && (
            <DailyPanel
              game="sudoku"
              date={today}
              details="Medium"
              solved={solved}
            />
          )}
          <PlayPreferences
            fixed={daily}
            label="Difficulty"
            note="Applies to your next puzzle."
            options={sudokuDifficulties}
            difficulty={settings.difficulty}
            onDifficulty={(difficulty) => update({ difficulty })}
            sound={settings.sound}
            onSound={(sound) => update({ sound })}
          />
        </section>
        <section className="settings">
          <div className="section-heading">
            <h2>Helpers</h2>
            <span>02</span>
          </div>
          <div className="number-setting">
            <div>
              <strong>Show conflicts</strong>
              <p>Highlight a digit repeated in a row, column or box</p>
            </div>
            <button
              className={`switch ${settings.showConflicts ? "on" : ""}`}
              role="switch"
              aria-checked={settings.showConflicts}
              aria-label="Show conflicts"
              onClick={() => update({ showConflicts: !settings.showConflicts })}
            >
              <span />
            </button>
          </div>
        </section>
        {!daily && (
          <button
            className="primary-button"
            disabled={preparing}
            onClick={() => sudoku.startNew(settings.difficulty)}
          >
            <Grid3X3 size={18} />
            New puzzle
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> One solution. No guessing needed.
        </p>
        <p className="save-note" role="status">
          {saveFailed
            ? "Saving unavailable. Keep this tab open to keep your progress."
            : "Progress saved on this device."}
        </p>
      </aside>

      <section className="play-panel">
        <div className="puzzle-heading">
          <div>
            <div className="eyebrow">
              {daily ? "TODAY'S PUZZLE" : "A LITTLE LOGIC"}
            </div>
            <h2>Sudoku</h2>
            <p>
              {preparing
                ? "Making a fresh puzzle…"
                : `${level} · fill each row, column and box with 1 to 9`}
            </p>
          </div>
          <span
            className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}
          >
            <span />
            {preparing
              ? "Preparing…"
              : solved
                ? "Solved!"
                : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            <SudokuBoard
              values={values}
              givens={game?.puzzle ?? EMPTY}
              notes={game?.notes ?? EMPTY}
              selected={sudoku.selected}
              conflicts={conflicts}
              solved={solved}
              preparing={preparing}
              onSelect={sudoku.setSelected}
            />
            <NumberPad
              counts={counts}
              notesMode={sudoku.notesMode}
              disabled={preparing || !game || solved}
              canUndo={Boolean(game?.history.length)}
              onDigit={sudoku.input}
              onErase={sudoku.erase}
              onUndo={sudoku.undo}
              onToggleNotes={() => sudoku.setNotesMode(!sudoku.notesMode)}
              onHint={sudoku.hint}
            />
          </div>
          <div className="stats">
            <div className="stat">
              <Timer size={18} />
              <strong>{formatTime(game?.elapsed ?? 0)}</strong>
              <span>TIME</span>
            </div>
            <div className="stat">
              <Grid3X3 size={18} />
              <strong>{preparing ? "–" : left}</strong>
              <span>LEFT</span>
            </div>
            <div className="stat">
              <Sparkles size={18} />
              <strong>{game?.hints ?? 0}</strong>
              <span>HINTS</span>
            </div>
            <div className="stat-buttons">
              <button
                disabled={preparing || !game || solved}
                onClick={sudoku.clear}
                title="Clear all your entries"
              >
                <RotateCcw size={17} />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>
        <div className="play-hint" aria-live="polite">
          {solved && game ? (
            <>
              <Sparkles size={16} />
              <span>
                Solved in {formatTime(game.elapsed)}
                {game.hints
                  ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}`
                  : " without hints"}
                {daily ? ". See you tomorrow!" : ". Fancy another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>
                {sudoku.notesMode
                  ? "Notes mode: numbers pencil in possibilities. Press N to switch back."
                  : "Select a cell, then pick a number. Arrow keys move, N toggles notes."}
              </span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button
              className="primary-button"
              onClick={() => sudoku.startNew(settings.difficulty)}
            >
              New puzzle <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
