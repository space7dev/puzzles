import { useCallback, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Flag,
  MousePointer2,
  Pickaxe,
  Sparkles,
  Timer,
  Undo2,
} from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { formatTime } from "../../lib/format";
import { loadRecord, saveRecord } from "../../lib/storage";
import { MINES_LEVELS } from "./logic";
import { dailyBoard, flagsLeft } from "./state";
import { defaultMinesSettings, MINES_SAVE_KEY, parseSavedMines } from "./storage";
import { useMines } from "./useMines";
import { MinesBoard } from "./MinesBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { MinesSettings, SavedMines } from "../../types/mines";
import "../../styles/mines.css";

const levels: readonly DropdownOption<Difficulty>[] = (
  ["easy", "medium", "hard"] as const
).map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
  description: `${MINES_LEVELS[value].size}×${MINES_LEVELS[value].size}, ${MINES_LEVELS[value].mines} mines`,
}));

const loadMines = async () => parseSavedMines(await loadRecord(MINES_SAVE_KEY));
const fallbackSave = (): SavedMines => ({ version: 1, settings: { ...defaultMinesSettings } });
const save = (value: SavedMines) => saveRecord(MINES_SAVE_KEY, value);

export default function MinesGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(loadMines, fallbackSave);
  return loaded ? (
    <MinesPlay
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

function MinesPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedMines;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<MinesSettings>(saved.settings);
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily
      ? (dailyFor(saved.daily, today) ?? dailyBoard(dailySeed("mines", today)))
      : saved.game,
  );
  const mines = useMines(initial, settings.difficulty, keyboardBlocked);
  const { game } = mines;
  useRecordSolve(
    solveOf("mines", game.status === "won", {
      seed: game.seed,
      daily: daily ? today : null,
      time: game.elapsed,
      assisted: game.mistakes > 0,
      variant: difficultyVariant(game.difficulty, game.size),
    }),
  );
  usePuzzleSound(settings.sound, {
    moves: game.moves,
    status: game.status === "won" ? "solved" : "playing",
  });
  const record = useMemo<SavedMines>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const level = levels.find((option) => option.value === game.difficulty)!;
  const startNew = () => mines.startNew(settings.difficulty);
  const pill = {
    ready: ["", "Ready when you are"],
    playing: ["playing", "Puzzle in progress"],
    won: ["solved", "Field cleared!"],
    lost: ["lost", "Oops, a mine"],
  }[game.status];

  return (
    <div className="workspace mines-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your field</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Every field can be cleared by logic alone, so you never have to
            guess.
          </p>
          {daily && (
            <DailyPanel
              game="mines"
              date={today}
              details={`${level.label} · ${level.description}`}
              solved={game.status === "won"}
            />
          )}
          <PlayPreferences
            fixed={daily}
            label="Difficulty"
            note="Applies to your next field."
            options={levels}
            difficulty={settings.difficulty}
            onDifficulty={(difficulty) => setSettings((s) => ({ ...s, difficulty }))}
            sound={settings.sound}
            onSound={(sound) => setSettings((s) => ({ ...s, sound }))}
          />
        </section>
        {!daily && (
          <button className="primary-button" onClick={startNew}>
            <Pickaxe size={18} />
            New field
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> First tap is safe. No guessing needed.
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
              {daily ? "TODAY'S PUZZLE" : "A LITTLE DEDUCTION"}
            </div>
            <h2>Mine Finder</h2>
            <p>
              {level.label} · {level.description}
            </p>
          </div>
          <span className={`status-pill ${pill[0]}`}>
            <span />
            {pill[1]}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            <MinesBoard
              game={game}
              selected={mines.selected}
              onSelect={mines.setSelected}
              onAct={mines.act}
              onFlag={mines.flag}
            />
            <div className="mode-switch" role="group" aria-label="Tap action">
              <button
                type="button"
                aria-pressed={mines.mode === "dig"}
                className={mines.mode === "dig" ? "pressed" : ""}
                onClick={() => mines.setMode("dig")}
              >
                <Pickaxe size={16} /> Dig
              </button>
              <button
                type="button"
                aria-pressed={mines.mode === "flag"}
                className={mines.mode === "flag" ? "pressed" : ""}
                onClick={() => mines.setMode("flag")}
              >
                <Flag size={16} /> Flag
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
              <Flag size={18} />
              <strong>{flagsLeft(game)}</strong>
              <span>MINES</span>
            </div>
            <div className="stat">
              <Undo2 size={18} />
              <strong>{game.mistakes}</strong>
              <span>UNDONE</span>
            </div>
          </div>
        </div>
        <div className="play-hint" aria-live="polite">
          {game.status === "won" ? (
            <>
              <Sparkles size={16} />
              <span>
                Cleared in {formatTime(game.elapsed)}
                {game.mistakes
                  ? ` with ${game.mistakes} undone mistake${game.mistakes === 1 ? "" : "s"}`
                  : ", not a single slip"}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : game.status === "lost" ? (
            <>
              <Sparkles size={16} />
              <span>That was a mine. Every field is solvable by logic, so take it back and look again.</span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>
                {game.status === "ready"
                  ? "Tap any cell to begin. The first tap is always safe."
                  : mines.mode === "flag"
                    ? "Flag mode: taps place flags. Switch back to Dig to open cells."
                    : "Tap to open a cell. Right-click, long-press or F to flag a mine."}
              </span>
            </>
          )}
        </div>
        {(game.status === "lost" || (game.status === "won" && !daily)) && (
          <div className="completion-actions">
            {game.status === "lost" && (
              <button onClick={mines.takeBack}>
                <Undo2 size={16} /> Undo mistake
              </button>
            )}
            {!daily && (
              <button className="primary-button" onClick={startNew}>
                New field <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
