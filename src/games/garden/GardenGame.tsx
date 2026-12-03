import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Flower2, Lightbulb, MousePointer2, RotateCcw, Sparkles, Timer, Undo2 } from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { formatTime } from "../../lib/format";
import { loadRecord, saveRecord } from "../../lib/storage";
import { GARDEN_LEVELS } from "./logic";
import { blockedCells, conflicts as findConflicts, flowersOf, newGarden } from "./state";
import { GARDEN_SAVE_KEY, defaultGardenSettings, parseSavedGarden } from "./storage";
import { useGarden } from "./useGarden";
import { GardenBoard } from "./GardenBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { GardenSettings, SavedGarden } from "../../types/garden";
import "../../styles/garden.css";

const size = (d: Difficulty) => GARDEN_LEVELS[d].size;
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${size("easy")}×${size("easy")}, a gentle start` },
  { value: "medium", label: "Medium", description: `${size("medium")}×${size("medium")}, a little lookahead` },
  { value: "hard", label: "Hard", description: `${size("hard")}×${size("hard")}, needs the clever steps` },
];
const DAILY_LEVEL: Difficulty = "medium";
const NONE = new Set<number>();

const load = async () => parseSavedGarden(await loadRecord(GARDEN_SAVE_KEY));
const fallback = (): SavedGarden => ({ version: 1, settings: { ...defaultGardenSettings } });
const save = (value: SavedGarden) => saveRecord(GARDEN_SAVE_KEY, value);

export default function GardenGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <GardenPlay saved={loaded.value} storageAvailable={loaded.available} keyboardBlocked={keyboardBlocked} daily={daily} />
  ) : (
    <div className="game-loading" role="status">
      Getting your garden ready…
    </div>
  );
}

function GardenPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedGarden;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<GardenSettings>(saved.settings);
  const update = (patch: Partial<GardenSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily ? (dailyFor(saved.daily, today) ?? newGarden(DAILY_LEVEL, dailySeed("garden", today))) : saved.game,
  );
  const garden = useGarden(initial, settings.difficulty, keyboardBlocked);
  const { game, preparing } = garden;
  const solved = game?.status === "solved";

  usePuzzleSound(settings.sound, { moves: game?.moves ?? 0, status: solved ? "solved" : "playing" });
  useRecordSolve(
    game &&
      solveOf("garden", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: difficultyVariant(game.difficulty, game.size),
      }),
  );
  const record = useMemo<SavedGarden>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: game && { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const conflicts = useMemo(() => (game ? findConflicts(game) : NONE), [game]);
  const blocked = useMemo(() => (game && settings.showBlocked ? blockedCells(game) : NONE), [game, settings.showBlocked]);
  const planted = game ? flowersOf(game).length : 0;
  const level = levels.find((option) => option.value === game?.difficulty);
  const startNew = () => garden.startNew(settings.difficulty);

  return (
    <div className="workspace garden-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your garden</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Every garden has exactly one answer, and you can always reach it by logic alone.
          </p>
          {daily && (
            <DailyPanel
              game="garden"
              date={today}
              details={`Medium · ${size(DAILY_LEVEL)}×${size(DAILY_LEVEL)}`}
              solved={solved}
            />
          )}
          <PlayPreferences
            fixed={daily}
            label="Difficulty"
            note="Applies to your next garden."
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
              <strong>Show blocked cells</strong>
              <p>Dot the cells your flowers already rule out</p>
            </div>
            <button
              className={`switch ${settings.showBlocked ? "on" : ""}`}
              role="switch"
              aria-checked={settings.showBlocked}
              aria-label="Show blocked cells"
              onClick={() => update({ showBlocked: !settings.showBlocked })}
            >
              <span />
            </button>
          </div>
        </section>
        {!daily && (
          <button className="primary-button" disabled={preparing} onClick={startNew}>
            <Flower2 size={18} />
            New garden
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
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE PLANTING"}</div>
            <h2>Garden Plots</h2>
            <p>
              {preparing || !game
                ? "Laying out a fresh garden…"
                : `${level?.label} · ${game.size}×${game.size} · one flower per row, column and bed`}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}>
            <span />
            {preparing ? "Preparing…" : solved ? "In full bloom!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            {game ? (
              <GardenBoard
                key={game.seed}
                game={game}
                selected={garden.selected}
                conflicts={conflicts}
                blocked={blocked}
                preparing={preparing}
                onTap={garden.tap}
                onStroke={garden.stroke}
              />
            ) : (
              <div className="board-frame">
                <div className="garden-board preparing" />
              </div>
            )}
            <div className="garden-tools">
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game?.history.length}
                onClick={garden.undo}
              >
                <Undo2 size={16} /> Undo
              </button>
              <button type="button" className="tool-button" disabled={preparing || solved || !game} onClick={garden.hint}>
                <Lightbulb size={16} /> Hint
              </button>
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game}
                onClick={garden.clear}
                title="Clear every flower and cross"
              >
                <RotateCcw size={16} /> Clear
              </button>
            </div>
          </div>
          <div className="stats">
            <div className="stat">
              <Timer size={18} />
              <strong>{formatTime(game?.elapsed ?? 0)}</strong>
              <span>TIME</span>
            </div>
            <div className="stat">
              <Flower2 size={18} />
              <strong>
                {planted}
                <small>/{game?.size ?? size(settings.difficulty)}</small>
              </strong>
              <span>FLOWERS</span>
            </div>
            <div className="stat">
              <Sparkles size={18} />
              <strong>{game?.hints ?? 0}</strong>
              <span>HINTS</span>
            </div>
          </div>
        </div>
        <div className="play-hint" aria-live="polite">
          {solved && game ? (
            <>
              <Sparkles size={16} />
              <span>
                In bloom in {formatTime(game.elapsed)}
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Plant another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>Tap once to cross a cell out, twice to plant a flower. Drag to cross out several.</span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button className="primary-button" onClick={startNew}>
              New garden <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
