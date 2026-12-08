import { useCallback, useMemo, useState } from "react";
import {
  ArrowRight,
  Brush,
  Check,
  Image as ImageIcon,
  Lightbulb,
  MousePointer2,
  RotateCcw,
  Shuffle,
  Sparkles,
  SquareX,
  Timer,
  Undo2,
} from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { newPuzzle } from "./state";
import { starterImages } from "../../data/images";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { formatTime } from "../../lib/format";
import { loadPictures } from "../../lib/pictures";
import { loadRecord, saveRecord } from "../../lib/storage";
import { NONOGRAM_SIZES } from "./logic";
import {
  defaultNonogramSettings,
  NONOGRAM_SAVE_KEY,
  parseSavedNonogram,
} from "./storage";
import { useNonogram } from "./useNonogram";
import { NonogramBoard } from "./NonogramBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { PuzzleImage } from "../../types/puzzle";
import type { Difficulty } from "../../types/session";
import type { NonogramSettings, SavedNonogram } from "../../types/nonogram";
import "../../styles/nonogram.css";

const sizes: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: "5×5, a quick warm-up" },
  { value: "medium", label: "Medium", description: "10×10, a proper think" },
  { value: "hard", label: "Hard", description: "15×15, settle in" },
];

type Loaded = { saved: SavedNonogram; pictures: PuzzleImage[] };
const load = async (): Promise<Loaded> => {
  const [saved, pictures] = await Promise.all([
    loadRecord(NONOGRAM_SAVE_KEY),
    loadPictures(),
  ]);
  return { saved: parseSavedNonogram(saved), pictures };
};
const fallback = (): Loaded => ({
  saved: { version: 1, settings: { ...defaultNonogramSettings } },
  pictures: starterImages,
});
const save = (value: SavedNonogram) => saveRecord(NONOGRAM_SAVE_KEY, value);

export default function NonogramGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <NonogramPlay
      saved={loaded.value.saved}
      pictures={loaded.value.pictures}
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

function NonogramPlay({
  saved,
  pictures,
  storageAvailable,
  keyboardBlocked,
  daily,
}: Loaded & { storageAvailable: boolean; keyboardBlocked: boolean; daily: boolean }) {
  const [settings, setSettings] = useState<NonogramSettings>(saved.settings);
  const update = (patch: Partial<NonogramSettings>) =>
    setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily
      ? (dailyFor(saved.daily, today) ?? newPuzzle("medium", dailySeed("nonogram", today)))
      : saved.game,
  );
  const nonogram = useNonogram(initial, settings, pictures, keyboardBlocked);
  const { game, preparing } = nonogram;

  usePuzzleSound(settings.sound, {
    moves: game?.moves ?? 0,
    status: game?.status === "solved" ? "solved" : "playing",
  });
  const record = useMemo<SavedNonogram>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: game && { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const solved = game?.status === "solved";
  // Zooming is offered only when the whole board's squares would be small.
  const [zoomable, setZoomable] = useState(false);
  const zoomed = settings.zoom && zoomable && !solved;
  const zoom = useCallback((next: boolean) => update({ zoom: next }), []);
  useRecordSolve(
    game &&
      solveOf("nonogram", solved, {
        seed: game.seed,
        daily: daily ? today : null,
        time: game.elapsed,
        assisted: game.hints > 0,
        variant: difficultyVariant(game.difficulty, game.size),
      }),
  );
  const toFill = game
    ? Math.max(
        0,
        game.solution.filter(Boolean).length - game.marks.filter((m) => m === 1).length,
      )
    : 0;
  const picture = game?.pictureId
    ? pictures.find((p) => p.id === game.pictureId)
    : undefined;
  const chosenPicture =
    pictures.find((p) => p.id === settings.pictureId) ?? pictures[0];
  const level = sizes.find((option) => option.value === game?.difficulty);
  const startNew = () =>
    void nonogram.startNew({ ...settings, pictureId: chosenPicture.id });

  return (
    <div className="workspace nonogram-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your puzzle</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Every puzzle can be solved line by line, with no guessing.
          </p>
          {daily && (
            <DailyPanel
              game="nonogram"
              date={today}
              details="Medium · 10×10"
              solved={solved}
            />
          )}
          <PlayPreferences
            fixed={daily}
            label="Size"
            note="Applies to your next puzzle."
            options={sizes}
            difficulty={settings.difficulty}
            onDifficulty={(difficulty) => update({ difficulty })}
            sound={settings.sound}
            onSound={(sound) => update({ sound })}
          />
        </section>
        {!daily && (
        <section className="settings">
          <div className="section-heading">
            <h2>Pattern</h2>
            <span>02</span>
          </div>
          <div className="mode-switch source-switch" role="group" aria-label="Pattern source">
            <button
              type="button"
              aria-pressed={settings.source === "random"}
              className={settings.source === "random" ? "pressed" : ""}
              onClick={() => update({ source: "random" })}
            >
              <Shuffle size={15} /> Random
            </button>
            <button
              type="button"
              aria-pressed={settings.source === "picture"}
              className={settings.source === "picture" ? "pressed" : ""}
              onClick={() => update({ source: "picture" })}
            >
              <ImageIcon size={15} /> From a picture
            </button>
          </div>
          {settings.source === "picture" && (
            <>
              <p className="panel-intro">
                Pictures come from your library in Sliding Picture. The photo is
                revealed when you solve it.
              </p>
              <div className="image-options">
                {pictures.map((item) => (
                  <button
                    key={item.id}
                    title={item.name}
                    aria-label={`Use ${item.name}`}
                    aria-pressed={item.id === chosenPicture.id}
                    className={`image-option ${item.id === chosenPicture.id ? "selected" : ""}`}
                    onClick={() => update({ pictureId: item.id })}
                  >
                    <img src={item.src} alt="" />
                    {item.id === chosenPicture.id && (
                      <span>
                        <Check size={13} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
        )}
        {!daily && (
          <button className="primary-button" disabled={preparing} onClick={startNew}>
            <Brush size={18} />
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
              {daily ? "TODAY'S PUZZLE" : "A LITTLE PATTERN"}
            </div>
            <h2>Nonogram</h2>
            <p>
              {preparing || !game
                ? "Drawing a fresh puzzle…"
                : `${level?.label} · ${game.size}×${game.size}${
                    game.source === "picture" ? " · from a picture" : ""
                  }${game.givens.length ? ` · ${game.givens.length} cells given` : ""}`}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : preparing ? "" : "playing"}`}>
            <span />
            {preparing ? "Preparing…" : solved ? "Solved!" : "Puzzle in progress"}
          </span>
        </div>
        {nonogram.notice && (
          <p className="error" role="alert">
            {nonogram.notice}
          </p>
        )}
        <div className="game-area">
          <div className="board-column">
            {game ? (
              <NonogramBoard
                key={game.seed}
                game={game}
                selected={nonogram.selected}
                mode={nonogram.mode}
                preparing={preparing}
                pictureSrc={picture?.src}
                zoomed={zoomed}
                onZoom={zoom}
                onZoomable={setZoomable}
                onSelect={nonogram.setSelected}
                onPaint={nonogram.paint}
                onToggle={nonogram.toggle}
              />
            ) : (
              <div className="board-frame">
                <div className="nonogram-placeholder" />
              </div>
            )}
            <div className="nonogram-tools">
              <div className="mode-switch" role="group" aria-label="Tap action">
                <button
                  type="button"
                  aria-pressed={nonogram.mode === "fill"}
                  className={nonogram.mode === "fill" ? "pressed" : ""}
                  onClick={() => nonogram.setMode("fill")}
                >
                  <Brush size={16} /> Fill
                </button>
                <button
                  type="button"
                  aria-pressed={nonogram.mode === "cross"}
                  className={nonogram.mode === "cross" ? "pressed" : ""}
                  onClick={() => nonogram.setMode("cross")}
                >
                  <SquareX size={16} /> Cross
                </button>
              </div>
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game?.history.length}
                onClick={nonogram.undo}
              >
                <Undo2 size={16} /> Undo
              </button>
              <button
                type="button"
                className="tool-button"
                disabled={preparing || solved || !game}
                onClick={nonogram.hint}
              >
                <Lightbulb size={16} /> Hint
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
              <Brush size={18} />
              <strong>{preparing ? "–" : toFill}</strong>
              <span>TO FILL</span>
            </div>
            <div className="stat">
              <Sparkles size={18} />
              <strong>{game?.hints ?? 0}</strong>
              <span>HINTS</span>
            </div>
            <div className="stat-buttons">
              <button
                disabled={preparing || !game || solved}
                onClick={nonogram.clear}
                title="Clear all your marks"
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
                {game.pictureName ? `: it's ${game.pictureName}` : ""}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>
                {zoomed
                  ? "Zoomed in: drag the clues or use two fingers to move around."
                  : nonogram.mode === "cross"
                    ? "Cross mode: mark cells you know are empty."
                    : "Tap or drag along a line to fill. Right-drag or Cross mode marks empty cells."}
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
