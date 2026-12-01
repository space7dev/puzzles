import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Calculator, Check, MousePointer2, RotateCcw, Sparkles, Timer } from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { NumberPad } from "../../components/NumberPad";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { formatTime } from "../../lib/format";
import { loadRecord, saveRecord } from "../../lib/storage";
import { CAGES_LEVELS } from "./logic";
import { findConflicts, givenCells, newCages, numberCounts } from "./state";
import { CAGES_SAVE_KEY, defaultCagesSettings, parseSavedCages } from "./storage";
import { useCages } from "./useCages";
import { CagesBoard } from "./CagesBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { CagesSettings, SavedCages } from "../../types/cages";
import "../../styles/cages.css";

const size = (d: Difficulty) => CAGES_LEVELS[d].size;
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${size("easy")}×${size("easy")}, add, subtract, multiply` },
  { value: "medium", label: "Medium", description: `${size("medium")}×${size("medium")}, all four operations` },
  { value: "hard", label: "Hard", description: `${size("hard")}×${size("hard")}, bigger cages` },
];
const DAILY_LEVEL: Difficulty = "medium";
const NO_CONFLICTS = { cells: new Set<number>(), cages: new Set<number>() };

const load = async () => parseSavedCages(await loadRecord(CAGES_SAVE_KEY));
const fallback = (): SavedCages => ({ version: 1, settings: { ...defaultCagesSettings } });
const save = (value: SavedCages) => saveRecord(CAGES_SAVE_KEY, value);

export default function CagesGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <CagesPlay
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

function CagesPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedCages;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<CagesSettings>(saved.settings);
  const update = (patch: Partial<CagesSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily ? (dailyFor(saved.daily, today) ?? newCages(DAILY_LEVEL, dailySeed("cages", today))) : saved.game,
  );
  const cages = useCages(initial, settings.difficulty, keyboardBlocked);
  const { game, preparing } = cages;
  const solved = game?.status === "solved";

  usePuzzleSound(settings.sound, {
    moves: game?.moves ?? 0,
    status: solved ? "solved" : "playing",
  });
  useRecordSolve(
    game &&
      solveOf("cages", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: difficultyVariant(game.difficulty, game.size),
      }),
  );
  const record = useMemo<SavedCages>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: game && { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const givens = useMemo(() => (game ? givenCells(game) : new Set<number>()), [game]);
  const conflicts = useMemo(
    () => (game && settings.showConflicts ? findConflicts(game) : NO_CONFLICTS),
    [game, settings.showConflicts],
  );
  const counts = useMemo(() => (game ? numberCounts(game) : []), [game]);
  const left = game ? game.entries.filter((value) => !value).length : 0;
  const level = levels.find((option) => option.value === game?.difficulty);
  const n = game?.size ?? size(settings.difficulty);

  return (
    <div className="workspace cages-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your puzzle</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Every puzzle has exactly one solution, and you can always reach it by logic alone.
          </p>
          {daily && (
            <DailyPanel game="cages" date={today} details={`Medium · ${size(DAILY_LEVEL)}×${size(DAILY_LEVEL)}`} solved={solved} />
          )}
          <PlayPreferences
            fixed={daily}
            label="Difficulty"
            note="Applies to your next puzzle."
            options={levels}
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
              <p>Highlight repeated numbers and full cages that miss their target</p>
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
          <button className="primary-button" disabled={preparing} onClick={() => cages.startNew(settings.difficulty)}>
            <Calculator size={18} />
            New puzzle
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> One solution. No guessing needed.
        </p>
        <p className="save-note" role="status">
          {saveFailed ? "Saving unavailable. Keep this tab open to keep your progress." : "Progress saved on this device."}
        </p>
      </aside>

      <section className="play-panel">
        <div className="puzzle-heading">
          <div>
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE ARITHMETIC"}</div>
            <h2>Math Cages</h2>
            <p>
              {preparing || !game
                ? "Making a fresh puzzle…"
                : `${level?.label} · ${game.size}×${game.size} · 1 to ${game.size} in every row and column`}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}>
            <span />
            {preparing ? "Preparing…" : solved ? "Solved!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            {game ? (
              <CagesBoard
                key={game.seed}
                size={game.size}
                cages={game.cages}
                values={game.entries}
                givens={givens}
                notes={game.notes}
                selected={cages.selected}
                conflicts={conflicts}
                solved={solved}
                preparing={preparing}
                onSelect={cages.setSelected}
              />
            ) : (
              <div className="board-frame">
                <div className="cages-board preparing" />
              </div>
            )}
            <NumberPad
              max={n}
              counts={counts}
              notesMode={cages.notesMode}
              disabled={preparing || !game || solved}
              canUndo={Boolean(game?.history.length)}
              onDigit={cages.input}
              onErase={cages.erase}
              onUndo={cages.undo}
              onToggleNotes={() => cages.setNotesMode(!cages.notesMode)}
              onHint={cages.hint}
            />
          </div>
          <div className="stats">
            <div className="stat">
              <Timer size={18} />
              <strong>{formatTime(game?.elapsed ?? 0)}</strong>
              <span>TIME</span>
            </div>
            <div className="stat">
              <Calculator size={18} />
              <strong>{preparing ? "–" : left}</strong>
              <span>LEFT</span>
            </div>
            <div className="stat">
              <Sparkles size={18} />
              <strong>{game?.hints ?? 0}</strong>
              <span>HINTS</span>
            </div>
            <div className="stat-buttons">
              <button disabled={preparing || !game || solved} onClick={cages.clear} title="Clear all your numbers">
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
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Fancy another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>
                {cages.notesMode
                  ? "Notes mode: numbers pencil in possibilities. Press N to switch back."
                  : `Select a cell, then pick 1 to ${n}. Each cage's numbers must make its target.`}
              </span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button className="primary-button" onClick={() => cages.startNew(settings.difficulty)}>
              New puzzle <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
