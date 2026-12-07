import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Grid3X3, MousePointer2, RotateCcw, Sigma, Sparkles, Timer } from "lucide-react";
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
import { SUMS_LEVELS } from "./logic";
import { combosLeft, newSums, shapeOf } from "./state";
import { SUMS_SAVE_KEY, defaultSumsSettings, parseSavedSums } from "./storage";
import { useSums } from "./useSums";
import { SumsBoard } from "./SumsBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { SavedSums, SumsGameState, SumsSettings } from "../../types/sums";
import "../../styles/sums.css";

/** Playing squares across: the board minus its clue row and column. */
const across = (d: Difficulty) => SUMS_LEVELS[d].size - 1;
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${across("easy")}×${across("easy")}, short runs` },
  { value: "medium", label: "Medium", description: `${across("medium")}×${across("medium")}, runs up to 5` },
  { value: "hard", label: "Hard", description: `${across("hard")}×${across("hard")}, more runs` },
];
const DAILY_LEVEL: Difficulty = "medium";
const EMPTY: number[] = [];

const load = async () => parseSavedSums(await loadRecord(SUMS_SAVE_KEY));
const fallback = (): SavedSums => ({ version: 1, settings: { ...defaultSumsSettings } });
const save = (value: SavedSums) => saveRecord(SUMS_SAVE_KEY, value);

export default function SumsGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <SumsPlay saved={loaded.value} storageAvailable={loaded.available} keyboardBlocked={keyboardBlocked} daily={daily} />
  ) : (
    <div className="game-loading" role="status">
      Getting your puzzle ready…
    </div>
  );
}

/** The digit sets that could still make the selected square's runs, as short text. */
function ComboHelp({ game, cell }: { game: SumsGameState; cell: number }) {
  const shape = useMemo(() => shapeOf(game), [game.white, game.size]);
  const lines = shape.at[cell].flatMap((run, k) => {
    if (run < 0) return [];
    const sets = combosLeft(game, shape.runs[run], game.sums[run]);
    const shown = sets.slice(0, 4).map((set) => set.join(""));
    return [
      {
        label: `${k === 0 ? "Across" : "Down"} ${game.sums[run]} in ${shape.runs[run].cells.length}`,
        text: sets.length ? shown.join(" · ") + (sets.length > 4 ? ` +${sets.length - 4} more` : "") : "no way left",
      },
    ];
  });
  return (
    <div className="sums-combos" aria-live="polite">
      {lines.map(({ label, text }) => (
        <span key={label}>
          <strong>{label}:</strong> {text}
        </span>
      ))}
    </div>
  );
}

function SumsPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedSums;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<SumsSettings>(saved.settings);
  const update = (patch: Partial<SumsSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily ? (dailyFor(saved.daily, today) ?? newSums(DAILY_LEVEL, dailySeed("sums", today))) : saved.game,
  );
  const play = useSums(initial, settings.difficulty, keyboardBlocked);
  const { game, preparing } = play;
  const solved = game?.status === "solved";

  usePuzzleSound(settings.sound, { moves: game?.moves ?? 0, status: solved ? "solved" : "playing" });
  useRecordSolve(
    game &&
      solveOf("sums", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: { ...difficultyVariant(game.difficulty, game.size - 1) },
      }),
  );
  const record = useMemo<SavedSums>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: game && { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const squares = game ? game.white.filter(Boolean).length : 0;
  const filled = game ? game.entries.filter(Boolean).length : 0;
  const level = levels.find((option) => option.value === game?.difficulty);
  const startNew = () => play.startNew(settings.difficulty);

  return (
    <div className="workspace sums-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your puzzle</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Fill the white squares with 1 to 9 so each run adds up to its clue, with no digit twice in a run.
          </p>
          {daily && (
            <DailyPanel game="sums" date={today} details={`Medium · ${across(DAILY_LEVEL)}×${across(DAILY_LEVEL)}`} solved={solved} />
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
              <strong>Show combinations</strong>
              <p>The digit sets that can make the selected square's sums</p>
            </div>
            <button
              className={`switch ${settings.combos ? "on" : ""}`}
              role="switch"
              aria-checked={settings.combos}
              aria-label="Show combinations"
              onClick={() => update({ combos: !settings.combos })}
            >
              <span />
            </button>
          </div>
        </section>
        {!daily && (
          <button className="primary-button" disabled={preparing} onClick={startNew}>
            <Sigma size={18} />
            New puzzle
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> One answer. No guessing needed.
        </p>
        <p className="save-note" role="status">
          {saveFailed ? "Saving unavailable. Keep this tab open to keep your progress." : "Progress saved on this device."}
        </p>
      </aside>

      <section className="play-panel">
        <div className="puzzle-heading">
          <div>
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE ADDING UP"}</div>
            <h2>Cross Sums</h2>
            <p>
              {preparing || !game ? "Making a fresh puzzle…" : `${level?.label} · ${game.size - 1}×${game.size - 1} · ${squares} squares`}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}>
            <span />
            {preparing ? "Preparing…" : solved ? "All adds up!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            {game ? (
              <SumsBoard key={game.seed} game={game} selected={play.selected} preparing={preparing} onSelect={play.setSelected} />
            ) : (
              <div className="board-fit">
                <div className="board-frame">
                  <div className="sums-board preparing" />
                </div>
              </div>
            )}
            {settings.combos && game && !solved && play.selected !== null && game.white[play.selected] ? (
              <ComboHelp game={game} cell={play.selected} />
            ) : (
              settings.combos && <div className="sums-combos" />
            )}
            <NumberPad
              counts={EMPTY}
              showLeft={false}
              notesMode={play.notesMode}
              disabled={preparing || !game || solved}
              canUndo={Boolean(game?.history.length)}
              onDigit={play.input}
              onErase={play.erase}
              onUndo={play.undo}
              onToggleNotes={() => play.setNotesMode(!play.notesMode)}
              onHint={play.hint}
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
              <strong>{preparing ? "–" : squares - filled}</strong>
              <span>LEFT</span>
            </div>
            <div className="stat">
              <Sparkles size={18} />
              <strong>{game?.hints ?? 0}</strong>
              <span>HINTS</span>
            </div>
            <div className="stat-buttons">
              <button disabled={preparing || !game || solved} onClick={play.clear} title="Clear all your digits and notes">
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
                All adds up in {formatTime(game.elapsed)}
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>
                {play.notesMode
                  ? "Notes mode: numbers pencil in possibilities. Press N to switch back."
                  : "Select a square, then pick a number. Arrow keys move, N toggles notes."}
              </span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button className="primary-button" onClick={startNew}>
              New puzzle <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
