import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Grid2x2, Lightbulb, Link2, MousePointer2, RotateCcw, Route, Sparkles, Timer, Undo2 } from "lucide-react";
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
import { DOTS_LEVELS } from "./logic";
import { filledCount, linkedCount, newDots } from "./state";
import { DOTS_SAVE_KEY, defaultDotsSettings, parseSavedDots } from "./storage";
import { useDots } from "./useDots";
import { DotsBoard } from "./DotsBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { DotsSettings, SavedDots } from "../../types/dots";
import "../../styles/dots.css";

const size = (d: Difficulty) => DOTS_LEVELS[d].size;
const pairs = (d: Difficulty) => DOTS_LEVELS[d].pairs.join("–");
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${size("easy")}×${size("easy")}, ${pairs("easy")} pairs` },
  { value: "medium", label: "Medium", description: `${size("medium")}×${size("medium")}, ${pairs("medium")} pairs` },
  { value: "hard", label: "Hard", description: `${size("hard")}×${size("hard")}, ${pairs("hard")} pairs` },
];
const DAILY_LEVEL: Difficulty = "medium";

const load = async () => parseSavedDots(await loadRecord(DOTS_SAVE_KEY));
const fallback = (): SavedDots => ({ version: 1, settings: { ...defaultDotsSettings } });
const save = (value: SavedDots) => saveRecord(DOTS_SAVE_KEY, value);

export default function DotsGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <DotsPlay saved={loaded.value} storageAvailable={loaded.available} keyboardBlocked={keyboardBlocked} daily={daily} />
  ) : (
    <div className="game-loading" role="status">
      Getting your puzzle ready…
    </div>
  );
}

function DotsPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedDots;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<DotsSettings>(saved.settings);
  const update = (patch: Partial<DotsSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily ? (dailyFor(saved.daily, today) ?? newDots(DAILY_LEVEL, dailySeed("dots", today))) : saved.game,
  );
  const dots = useDots(initial, settings.difficulty, keyboardBlocked);
  const { game, preparing } = dots;
  const solved = game?.status === "solved";

  usePuzzleSound(settings.sound, { moves: game?.moves ?? 0, status: solved ? "solved" : "playing" });
  useRecordSolve(
    game &&
      solveOf("dots", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: difficultyVariant(game.difficulty, game.size),
      }),
  );
  const record = useMemo<SavedDots>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: game && { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const total = game ? game.size * game.size : 0;
  const linked = game ? linkedCount(game) : 0;
  const filled = game ? filledCount(game) : 0;
  const allLinked = game !== undefined && !solved && linked === game.pairs.length;
  const level = levels.find((option) => option.value === game?.difficulty);
  const startNew = () => dots.startNew(settings.difficulty);

  return (
    <div className="workspace dots-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your board</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Join every pair of matching dots. Lines can't cross, and together they must fill the whole board.
          </p>
          {daily && (
            <DailyPanel
              game="dots"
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
            <Route size={18} />
            New board
            <ArrowRight size={18} />
          </button>
        )}
        <p className="solvable-note">
          <Check size={13} /> Every board has exactly one answer.
        </p>
        <p className="save-note" role="status">
          {saveFailed ? "Saving unavailable. Keep this tab open to keep your progress." : "Progress saved on this device."}
        </p>
      </aside>

      <section className="play-panel">
        <div className="puzzle-heading">
          <div>
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE LINKING"}</div>
            <h2>Link the Dots</h2>
            <p>
              {preparing || !game
                ? "Laying out a fresh board…"
                : `${level?.label} · ${game.size}×${game.size} · ${game.pairs.length} pairs`}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}>
            <span />
            {preparing ? "Preparing…" : solved ? "All linked!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            {game && dots.paths ? (
              <DotsBoard
                key={game.seed}
                game={game}
                paths={dots.paths}
                stroke={dots.stroke}
                selected={dots.selected}
                preparing={preparing}
                onSelect={dots.setSelected}
                onBegin={dots.begin}
                onExtend={dots.extend}
                onEnd={dots.end}
              />
            ) : (
              <div className="board-frame">
                <div className="dots-board preparing" />
              </div>
            )}
            <div className="dots-tools">
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game?.history.length}
                onClick={dots.undo}
              >
                <Undo2 size={16} /> Undo
              </button>
              <button type="button" className="tool-button" disabled={preparing || solved || !game} onClick={dots.hint}>
                <Lightbulb size={16} /> Hint
              </button>
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game?.paths.some((path) => path.length)}
                onClick={dots.clear}
                title="Clear every line"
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
              <Link2 size={18} />
              <strong>
                {linked}
                <small>/{game?.pairs.length ?? DOTS_LEVELS[settings.difficulty].pairs[0]}</small>
              </strong>
              <span>LINKED</span>
            </div>
            <div className="stat">
              <Grid2x2 size={18} />
              <strong>
                {total ? Math.round((filled / total) * 100) : 0}
                <small>%</small>
              </strong>
              <span>FILLED</span>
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
                All linked in {formatTime(game.elapsed)}
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : allLinked ? (
            <>
              <Grid2x2 size={16} />
              <span>
                Every pair is linked, but {total - filled} square{total - filled === 1 ? " is" : "s are"} still empty.
                The lines must fill the whole board.
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>Drag from a dot to its partner. Drag over a line to cut it; tap a dot to clear its line.</span>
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
