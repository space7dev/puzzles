import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, CircleDot, Lightbulb, MousePointer2, Network, RotateCcw, Sparkles, Timer, Undo2 } from "lucide-react";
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
import { BRIDGES_LEVELS } from "./logic";
import { doneCount, newBridges } from "./state";
import { BRIDGES_SAVE_KEY, defaultBridgesSettings, parseSavedBridges } from "./storage";
import { useBridges } from "./useBridges";
import { BridgesBoard } from "./BridgesBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { BridgesSettings, SavedBridges } from "../../types/bridges";
import "../../styles/bridges.css";

const size = (d: Difficulty) => BRIDGES_LEVELS[d].size;
const islands = (d: Difficulty) => BRIDGES_LEVELS[d].islands.join("–");
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${size("easy")}×${size("easy")}, ${islands("easy")} islands` },
  { value: "medium", label: "Medium", description: `${size("medium")}×${size("medium")}, ${islands("medium")} islands` },
  { value: "hard", label: "Hard", description: `${size("hard")}×${size("hard")}, ${islands("hard")} islands` },
];
const DAILY_LEVEL: Difficulty = "medium";

const load = async () => parseSavedBridges(await loadRecord(BRIDGES_SAVE_KEY));
const fallback = (): SavedBridges => ({ version: 1, settings: { ...defaultBridgesSettings } });
const save = (value: SavedBridges) => saveRecord(BRIDGES_SAVE_KEY, value);

export default function BridgesGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <BridgesPlay saved={loaded.value} storageAvailable={loaded.available} keyboardBlocked={keyboardBlocked} daily={daily} />
  ) : (
    <div className="game-loading" role="status">
      Getting your puzzle ready…
    </div>
  );
}

function BridgesPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedBridges;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<BridgesSettings>(saved.settings);
  const update = (patch: Partial<BridgesSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily ? (dailyFor(saved.daily, today) ?? newBridges(DAILY_LEVEL, dailySeed("bridges", today))) : saved.game,
  );
  const play = useBridges(initial, settings.difficulty, keyboardBlocked);
  const { game, links } = play;
  const solved = game.status === "solved";

  usePuzzleSound(settings.sound, { moves: game.moves, status: solved ? "solved" : "playing" });
  useRecordSolve(
    solveOf("bridges", solved, {
      seed: game.seed,
      daily: daily ? today : null,
      time: game.elapsed,
      assisted: game.hints > 0,
      variant: difficultyVariant(game.difficulty, game.size),
    }),
  );
  const record = useMemo<SavedBridges>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const done = doneCount(game, links);
  const total = game.islands.length;
  const allDone = !solved && done === total;
  const level = levels.find((option) => option.value === game.difficulty);
  const startNew = () => play.startNew(settings.difficulty);

  return (
    <div className="workspace bridges-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your islands</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Join the islands with bridges so each has as many as its number, no bridges cross, and every island is
            connected.
          </p>
          {daily && (
            <DailyPanel
              game="bridges"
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
          <button className="primary-button" onClick={startNew}>
            <Network size={18} />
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
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE CONNECTING"}</div>
            <h2>Number Bridges</h2>
            <p>
              {level?.label} · {game.size}×{game.size} · {total} islands
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : "playing"}`}>
            <span />
            {solved ? "All connected!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            <BridgesBoard
              key={game.seed}
              game={game}
              links={links}
              selected={play.selected}
              onSelect={play.setSelected}
              onCycle={play.cycle}
            />
            <div className="bridges-tools">
              <button type="button" className="tool-button" disabled={solved || !game.history.length} onClick={play.undo}>
                <Undo2 size={16} /> Undo
              </button>
              <button type="button" className="tool-button" disabled={solved} onClick={play.hint}>
                <Lightbulb size={16} /> Hint
              </button>
              <button
                type="button"
                className="tool-button"
                disabled={solved || game.bridges.every((value) => !value)}
                onClick={play.clear}
                title="Remove every bridge"
              >
                <RotateCcw size={16} /> Clear
              </button>
            </div>
          </div>
          <div className="stats">
            <div className="stat">
              <Timer size={18} />
              <strong>{formatTime(game.elapsed)}</strong>
              <span>TIME</span>
            </div>
            <div className="stat">
              <CircleDot size={18} />
              <strong>
                {done}
                <small>/{total}</small>
              </strong>
              <span>ISLANDS</span>
            </div>
            <div className="stat">
              <Sparkles size={18} />
              <strong>{game.hints}</strong>
              <span>HINTS</span>
            </div>
          </div>
        </div>
        <div className="play-hint" aria-live="polite">
          {solved ? (
            <>
              <Sparkles size={16} />
              <span>
                All connected in {formatTime(game.elapsed)}
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : allDone ? (
            <>
              <Network size={16} />
              <span>Every island has its bridges, but they don't all join up yet. Every island must connect to every other.</span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>Drag from an island toward another to build a bridge; again for a double. Tap a bridge to change it.</span>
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
