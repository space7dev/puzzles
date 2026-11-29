import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Droplets, Lightbulb, MousePointer2, RotateCw, Sparkles, Timer, Undo2, Waypoints } from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { newPipes } from "./state";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { formatTime } from "../../lib/format";
import { loadRecord, saveRecord } from "../../lib/storage";
import { PIPE_SIZES } from "./logic";
import { defaultPipesSettings, parseSavedPipes, PIPES_SAVE_KEY } from "./storage";
import { usePipes } from "./usePipes";
import { PipesBoard } from "./PipesBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { PipesSettings, SavedPipes } from "../../types/pipes";
import "../../styles/pipes.css";

const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${PIPE_SIZES.easy}×${PIPE_SIZES.easy}, a gentle start` },
  { value: "medium", label: "Medium", description: `${PIPE_SIZES.medium}×${PIPE_SIZES.medium}, more junctions` },
  { value: "hard", label: "Hard", description: `${PIPE_SIZES.hard}×${PIPE_SIZES.hard}, a proper network` },
];

const load = async () => parseSavedPipes(await loadRecord(PIPES_SAVE_KEY));
const fallback = (): SavedPipes => ({ version: 1, settings: { ...defaultPipesSettings } });
const save = (value: SavedPipes) => saveRecord(PIPES_SAVE_KEY, value);

export default function PipesGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <PipesPlay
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

function PipesPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedPipes;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<PipesSettings>(saved.settings);
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily
      ? (dailyFor(saved.daily, today) ?? newPipes("medium", dailySeed("pipes", today)))
      : saved.game,
  );
  const pipes = usePipes(initial, settings.difficulty, keyboardBlocked);
  const { game, reached } = pipes;
  usePuzzleSound(settings.sound, { moves: game.moves, status: game.status });
  useRecordSolve(
    solveOf("pipes", game.status === "solved", {
      seed: game.seed,
      daily: daily ? today : null,
      time: game.elapsed,
      assisted: game.hints > 0,
      variant: difficultyVariant(game.difficulty, game.size),
    }),
  );
  const record = useMemo<SavedPipes>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const solved = game.status === "solved";
  const level = levels.find((option) => option.value === game.difficulty)!;
  const startNew = () => pipes.startNew(settings.difficulty);

  return (
    <div className="workspace pipes-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your network</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Turn the tiles until water reaches every pipe. Any arrangement that
            connects them all counts.
          </p>
          {daily && (
            <DailyPanel
              game="pipes"
              date={today}
              details={`${level.label} · ${PIPE_SIZES.medium}×${PIPE_SIZES.medium}`}
              solved={solved}
            />
          )}
          <PlayPreferences
            fixed={daily}
            label="Difficulty"
            note="Applies to your next network."
            options={levels}
            difficulty={settings.difficulty}
            onDifficulty={(difficulty) => setSettings((s) => ({ ...s, difficulty }))}
            sound={settings.sound}
            onSound={(sound) => setSettings((s) => ({ ...s, sound }))}
          />
        </section>
        {!daily && (
          <button className="primary-button" onClick={startNew}>
            <Waypoints size={18} />
            New network
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> Every network can be fully connected.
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
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE FLOW"}</div>
            <h2>Pipe Connect</h2>
            <p>
              {level.label} · {level.description}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : "playing"}`}>
            <span />
            {solved ? "All connected!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            <PipesBoard
              key={game.seed}
              game={game}
              reached={reached}
              selected={pipes.selected}
              onSelect={pipes.setSelected}
              onTurn={pipes.turn}
              onLock={pipes.lock}
            />
            <div className="pipes-tools">
              <button type="button" className="tool-button" disabled={solved || !game.history.length} onClick={pipes.undo}>
                <Undo2 size={16} /> Undo
              </button>
              <button type="button" className="tool-button" disabled={solved} onClick={pipes.hint}>
                <Lightbulb size={16} /> Hint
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
              <Droplets size={18} />
              <strong>
                {Math.round((reached.size / game.pipes.length) * 100)}
                <small>%</small>
              </strong>
              <span>FLOWING</span>
            </div>
            <div className="stat">
              <RotateCw size={18} />
              <strong>{game.moves}</strong>
              <span>TURNS</span>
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
                Connected in {formatTime(game.elapsed)} with {game.moves} turns.
                {daily ? " See you tomorrow!" : " Another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>Tap a tile to turn it. Right-click, long-press or L locks a tile you're sure of.</span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button className="primary-button" onClick={startNew}>
              New network <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
