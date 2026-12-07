import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Lamp, Lightbulb, MousePointer2, RotateCcw, Sparkles, Sun, Timer, Undo2 } from "lucide-react";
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
import { LIGHT_LEVELS } from "./logic";
import { newLight, viewOf } from "./state";
import { LIGHT_SAVE_KEY, defaultLightSettings, parseSavedLight } from "./storage";
import { useLight } from "./useLight";
import { LightBoard } from "./LightBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { LightSettings, SavedLight } from "../../types/light";
import "../../styles/light.css";

const size = (d: Difficulty) => LIGHT_LEVELS[d].size;
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${size("easy")}×${size("easy")}, plenty of numbers` },
  { value: "medium", label: "Medium", description: `${size("medium")}×${size("medium")}, fewer numbers` },
  { value: "hard", label: "Hard", description: `${size("hard")}×${size("hard")}, think a step ahead` },
];
const DAILY_LEVEL: Difficulty = "medium";

const load = async () => parseSavedLight(await loadRecord(LIGHT_SAVE_KEY));
const fallback = (): SavedLight => ({ version: 1, settings: { ...defaultLightSettings } });
const save = (value: SavedLight) => saveRecord(LIGHT_SAVE_KEY, value);

export default function LightGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <LightPlay saved={loaded.value} storageAvailable={loaded.available} keyboardBlocked={keyboardBlocked} daily={daily} />
  ) : (
    <div className="game-loading" role="status">
      Getting your puzzle ready…
    </div>
  );
}

function LightPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedLight;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<LightSettings>(saved.settings);
  const update = (patch: Partial<LightSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily ? (dailyFor(saved.daily, today) ?? newLight(DAILY_LEVEL, dailySeed("light", today))) : saved.game,
  );
  const play = useLight(initial, settings.difficulty, keyboardBlocked);
  const { game, preparing } = play;
  const solved = game?.status === "solved";

  usePuzzleSound(settings.sound, { moves: game?.moves ?? 0, status: solved ? "solved" : "playing" });
  useRecordSolve(
    game &&
      solveOf("light", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: difficultyVariant(game.difficulty, game.size),
      }),
  );
  const record = useMemo<SavedLight>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: game && { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const view = useMemo(() => game && viewOf(game), [game]);
  const lamps = game?.marks.filter((mark) => mark === 1).length ?? 0;
  const clashes = view?.clash.filter(Boolean).length ?? 0;
  const level = levels.find((option) => option.value === game?.difficulty);
  const startNew = () => play.startNew(settings.difficulty);

  return (
    <div className="workspace light-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your board</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Light every white square. Lamps shine along their row and column up to a wall, may not shine on each
            other, and a number says how many lamps touch that wall.
          </p>
          {daily && (
            <DailyPanel
              game="light"
              date={today}
              details={`Medium · ${size(DAILY_LEVEL)}×${size(DAILY_LEVEL)}`}
              solved={solved}
            />
          )}
          <PlayPreferences
            fixed={daily}
            label="Difficulty"
            note="Applies to your next board."
            options={levels}
            difficulty={settings.difficulty}
            onDifficulty={(difficulty) => update({ difficulty })}
            sound={settings.sound}
            onSound={(sound) => update({ sound })}
          />
        </section>
        {!daily && (
          <button className="primary-button" disabled={preparing} onClick={startNew}>
            <Lamp size={18} />
            New board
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
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE LIGHT"}</div>
            <h2>Lamplight</h2>
            <p>
              {preparing || !game ? "Laying out a fresh board…" : `${level?.label} · ${game.size}×${game.size}`}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}>
            <span />
            {preparing ? "Preparing…" : solved ? "All lit!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            {game ? (
              <LightBoard
                key={game.seed}
                game={game}
                selected={play.selected}
                preparing={preparing}
                onSelect={play.setSelected}
                onCycle={play.cycle}
                onMark={play.mark}
              />
            ) : (
              <div className="board-fit">
                <div className="board-frame">
                  <div className="light-board preparing" />
                </div>
              </div>
            )}
            <div className="light-tools">
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game?.history.length}
                onClick={play.undo}
              >
                <Undo2 size={16} /> Undo
              </button>
              <button type="button" className="tool-button" disabled={preparing || solved || !game} onClick={play.hint}>
                <Lightbulb size={16} /> Hint
              </button>
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game?.marks.some(Boolean)}
                onClick={play.clear}
                title="Clear every lamp and dot"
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
              <Sun size={18} />
              <strong>
                {view && view.whites ? Math.round((view.litCount / view.whites) * 100) : 0}
                <small>%</small>
              </strong>
              <span>LIT</span>
            </div>
            <div className="stat">
              <Lamp size={18} />
              <strong>{lamps}</strong>
              <span>LAMPS</span>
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
                All lit in {formatTime(game.elapsed)}
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : clashes ? (
            <>
              <Lamp size={16} />
              <span>Two lamps are shining on each other. Only one of them can stay.</span>
            </>
          ) : view && view.litCount === view.whites ? (
            <>
              <Sun size={16} />
              <span>Everything is lit, but a numbered wall doesn't have the right lamps beside it yet.</span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>Tap a square for a lamp, again for a dot (no lamp here), again to clear. Right-click marks a dot.</span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button className="primary-button" onClick={startNew}>
              New board <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
