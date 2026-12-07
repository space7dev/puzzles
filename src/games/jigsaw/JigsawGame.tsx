import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, LayoutGrid, Lightbulb, MousePointer2, Puzzle, Sparkles, Timer } from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { formatTime } from "../../lib/format";
import { loadPictures } from "../../lib/pictures";
import { loadRecord, saveRecord } from "../../lib/storage";
import { randomSeed } from "../../lib/rng";
import { starterImages } from "../../data/images";
import { JIGSAW_LEVELS, layoutFor, type Layout } from "./logic";
import { newJigsaw, placedCount } from "./state";
import { JIGSAW_SAVE_KEY, defaultJigsawSettings, parseSavedJigsaw } from "./storage";
import { useJigsaw } from "./useJigsaw";
import { JigsawBoard } from "./JigsawBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { PuzzleImage } from "../../types/puzzle";
import type { JigsawSettings, SavedJigsaw } from "../../types/jigsaw";
import "../../styles/jigsaw.css";

const pieces = (d: Difficulty) => JIGSAW_LEVELS[d] ** 2;
const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${pieces("easy")} pieces` },
  { value: "medium", label: "Medium", description: `${pieces("medium")} pieces` },
  { value: "hard", label: "Hard", description: `${pieces("hard")} pieces` },
];
const DAILY_LEVEL: Difficulty = "medium";

type Loaded = { saved: SavedJigsaw; pictures: PuzzleImage[] };
const load = async (): Promise<Loaded> => {
  const [saved, pictures] = await Promise.all([loadRecord(JIGSAW_SAVE_KEY), loadPictures()]);
  return { saved: parseSavedJigsaw(saved), pictures };
};
const fallback = (): Loaded => ({
  saved: { version: 1, settings: { ...defaultJigsawSettings } },
  pictures: starterImages,
});
const save = (value: SavedJigsaw) => saveRecord(JIGSAW_SAVE_KEY, value);

export default function JigsawGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <JigsawPlay {...loaded.value} storageAvailable={loaded.available} keyboardBlocked={keyboardBlocked} daily={daily} />
  ) : (
    <div className="game-loading" role="status">
      Getting your puzzle ready…
    </div>
  );
}

/** A first guess at the layout, before the play area has been measured. */
const guessWide = () => typeof window !== "undefined" && window.innerWidth > 900;

/**
 * Whether the tray goes beside the board (rather than under it): whichever
 * shows the pieces bigger in the room the board has on screen.
 */
function useWide(ref: React.RefObject<HTMLElement | null>, size: React.RefObject<number>) {
  const [wide, setWide] = useState(guessWide);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const room = element.querySelector(".board-fit")?.getBoundingClientRect();
      if (!room?.width || !room.height) return;
      const scale = ({ view }: Layout) => Math.min(room.width / view.w, room.height / view.h);
      setWide(scale(layoutFor(size.current, true)) >= scale(layoutFor(size.current, false)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, size]);
  return wide;
}

function JigsawPlay({
  saved,
  pictures,
  storageAvailable,
  keyboardBlocked,
  daily,
}: Loaded & { storageAvailable: boolean; keyboardBlocked: boolean; daily: boolean }) {
  const [settings, setSettings] = useState<JigsawSettings>(saved.settings);
  const update = (patch: Partial<JigsawSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const [today] = useState(todayKey);
  const chosen = pictures.find((p) => p.id === settings.pictureId) ?? pictures[0];
  const [initial] = useState(() => {
    if (daily) {
      const seed = dailySeed("jigsaw", today);
      return dailyFor(saved.daily, today) ?? newJigsaw(DAILY_LEVEL, seed, starterImages[seed % starterImages.length], guessWide());
    }
    // A puzzle whose picture has since been removed can't be shown; start a fresh one.
    const kept = saved.game && pictures.some((p) => p.id === saved.game!.pictureId) ? saved.game : undefined;
    return kept ?? newJigsaw(settings.difficulty, randomSeed(), chosen, guessWide());
  });
  const stage = useRef<HTMLDivElement>(null);
  const size = useRef(initial.size);
  const wide = useWide(stage, size);
  const jigsaw = useJigsaw(initial, wide, keyboardBlocked);
  const { game, layout } = jigsaw;
  size.current = game.size;
  const solved = game.status === "solved";
  const placed = placedCount(game);
  const total = game.size * game.size;
  const picture =
    pictures.find((p) => p.id === game.pictureId) ?? starterImages.find((p) => p.id === game.pictureId) ?? starterImages[0];

  const level = levels.find((option) => option.value === game.difficulty);
  usePuzzleSound(settings.sound, { moves: placed, status: solved ? "solved" : "playing" });
  useRecordSolve(
    solveOf("jigsaw", solved, {
      seed: game.seed,
      daily: daily ? today : null,
      time: game.elapsed,
      assisted: game.hints > 0,
      variant: { ...difficultyVariant(game.difficulty), label: `${level?.label} · ${total} pieces` },
    }),
  );
  const record = useMemo<SavedJigsaw>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);
  const startNew = () => jigsaw.startNew(settings.difficulty, chosen);

  return (
    <div className="workspace jigsaw-workspace">
      <aside className="control-panel jigsaw-controls">
        <section className="jigsaw-picture">
          <div className="section-heading">
            <h2>Your jigsaw</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">
            Drag each piece to its place in the picture. Pieces snap in when they're close, and fit
            together when you drop them next to a neighbour.
          </p>
          {daily && (
            <DailyPanel game="jigsaw" date={today} details={`Medium · ${pieces(DAILY_LEVEL)} pieces`} solved={solved} />
          )}
          {!daily && (
            <>
              <p className="panel-intro">Pictures come from your library in Sliding Picture.</p>
              <div className="image-options">
                {pictures.map((item) => (
                  <button
                    key={item.id}
                    title={item.name}
                    aria-label={`Use ${item.name}`}
                    aria-pressed={item.id === chosen.id}
                    className={`image-option ${item.id === chosen.id ? "selected" : ""}`}
                    onClick={() => update({ pictureId: item.id })}
                  >
                    <img src={item.src} alt="" />
                    {item.id === chosen.id && (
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
        <section className="jigsaw-options">
          <PlayPreferences
            fixed={daily}
            label="Pieces"
            note="Applies to your next jigsaw."
            options={levels}
            difficulty={settings.difficulty}
            onDifficulty={(difficulty) => update({ difficulty })}
            sound={settings.sound}
            onSound={(sound) => update({ sound })}
          />
          {!daily && (
            <button className="primary-button" onClick={startNew}>
              <Puzzle size={18} />
              New jigsaw
              <ArrowRight size={18} />
            </button>
          )}
          <p className="save-note" role="status">
            {saveFailed ? "Saving unavailable. Keep this tab open to keep your progress." : "Progress saved on this device."}
          </p>
        </section>
        <section className="settings jigsaw-helpers">
          <div className="section-heading">
            <h2>Helpers</h2>
            <span>02</span>
          </div>
          <div className="number-setting">
            <div>
              <strong>Picture guide</strong>
              <p>A faint copy of the picture on the board</p>
            </div>
            <button
              className={`switch ${settings.guide ? "on" : ""}`}
              role="switch"
              aria-checked={settings.guide}
              aria-label="Picture guide"
              onClick={() => update({ guide: !settings.guide })}
            >
              <span />
            </button>
          </div>
        </section>
      </aside>

      <section className="play-panel">
        <div className="puzzle-heading">
          <div>
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "PIECE BY PIECE"}</div>
            <h2>Jigsaw</h2>
            <p>
              {level?.label} · {total} pieces · {game.pictureName}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : "playing"}`}>
            <span />
            {solved ? "Complete!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="jigsaw-stage" ref={stage}>
          <JigsawBoard
            key={game.seed}
            game={game}
            layout={layout}
            src={picture.src}
            guide={settings.guide}
            selected={jigsaw.selected}
            onSelect={jigsaw.setSelected}
            onDrop={jigsaw.drop}
          />
          <div className="jigsaw-tools">
            <button type="button" className="tool-button" disabled={solved} onClick={jigsaw.tidy} title="Lay loose pieces out in rows, edges first">
              <LayoutGrid size={16} /> Tidy tray
            </button>
            <button type="button" className="tool-button" disabled={solved} onClick={jigsaw.hint}>
              <Lightbulb size={16} /> Hint
            </button>
          </div>
          <div className="stats jigsaw-stats">
            <div className="stat">
              <Timer size={18} />
              <strong>{formatTime(game.elapsed)}</strong>
              <span>TIME</span>
            </div>
            <div className="stat">
              <Puzzle size={18} />
              <strong>
                {placed}
                <small>/{total}</small>
              </strong>
              <span>PLACED</span>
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
                Complete in {formatTime(game.elapsed)}
                {game.hints ? ` with ${game.hints} hint${game.hints === 1 ? "" : "s"}` : " without hints"}
                {daily ? ". See you tomorrow!" : ". Another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>Drag a piece to where it belongs. Keyboard: N picks a piece, arrows move it (Shift for bigger steps).</span>
            </>
          )}
        </div>
        {solved && !daily && (
          <div className="completion-actions">
            <button className="primary-button" onClick={startNew}>
              New jigsaw <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
