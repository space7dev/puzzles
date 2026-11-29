import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Lightbulb, MousePointer2, Sparkles, TextSearch, Timer, WholeWord } from "lucide-react";
import { Dropdown } from "../../components/Dropdown";
import { PlayPreferences } from "../../components/PlayPreferences";
import { DailyPanel } from "../../components/DailyPanel";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { dailyFor, dailySeed, todayKey } from "../../lib/daily";
import { difficultyVariant } from "../../lib/stats";
import { newWordSearch } from "./state";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { formatTime } from "../../lib/format";
import { loadRecord, saveRecord } from "../../lib/storage";
import { WORDS_LEVELS } from "./logic";
import { wordThemes } from "./themes";
import { defaultWordsSettings, parseSavedWords, WORDS_SAVE_KEY } from "./storage";
import { useWords } from "./useWords";
import { BAND_COLORS, WordsBoard } from "./WordsBoard";
import type { DropdownOption } from "../../types/dropdown";
import type { GameProps } from "../../types/game";
import type { Difficulty } from "../../types/session";
import type { SavedWords, WordsSettings } from "../../types/words";
import "../../styles/words.css";

const levels: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: `${WORDS_LEVELS.easy.size}×${WORDS_LEVELS.easy.size}, across and down` },
  { value: "medium", label: "Medium", description: `${WORDS_LEVELS.medium.size}×${WORDS_LEVELS.medium.size}, plus diagonals` },
  { value: "hard", label: "Hard", description: `${WORDS_LEVELS.hard.size}×${WORDS_LEVELS.hard.size}, any direction` },
];
const themeOptions: readonly DropdownOption<string>[] = [
  { value: "any", label: "Surprise me", description: "A different theme each time" },
  ...wordThemes.map((theme) => ({ value: theme.id, label: theme.name })),
];

const load = async () => parseSavedWords(await loadRecord(WORDS_SAVE_KEY));
const fallback = (): SavedWords => ({ version: 1, settings: { ...defaultWordsSettings } });
const save = (value: SavedWords) => saveRecord(WORDS_SAVE_KEY, value);

export default function WordsGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(load, fallback);
  return loaded ? (
    <WordsPlay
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

function WordsPlay({
  saved,
  storageAvailable,
  keyboardBlocked,
  daily,
}: {
  saved: SavedWords;
  storageAvailable: boolean;
  keyboardBlocked: boolean;
  daily: boolean;
}) {
  const [settings, setSettings] = useState<WordsSettings>(saved.settings);
  const update = (patch: Partial<WordsSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const [today] = useState(todayKey);
  const [initial] = useState(() =>
    daily
      ? (dailyFor(saved.daily, today) ?? newWordSearch("medium", "any", dailySeed("words", today)))
      : saved.game,
  );
  const words = useWords(initial, settings, keyboardBlocked);
  const { game } = words;
  usePuzzleSound(settings.sound, { moves: game.moves, status: game.status });
  useRecordSolve(
    solveOf("words", game.status === "solved", {
      seed: game.seed,
      daily: daily ? today : null,
      time: game.elapsed,
      assisted: game.hints > 0,
      variant: difficultyVariant(game.difficulty, game.size),
    }),
  );
  const record = useMemo<SavedWords>(
    () =>
      daily
        ? { version: 1, settings, game: saved.game, daily: { date: today, game } }
        : { version: 1, settings, game, daily: saved.daily },
    [settings, game, daily, saved, today],
  );
  const saveFailed = useAutosave(record, useCallback(save, []), storageAvailable);

  const solved = game.status === "solved";
  const level = levels.find((option) => option.value === game.difficulty)!;
  const startNew = () => words.startNew(settings);

  return (
    <div className="workspace words-workspace">
      <aside className="control-panel">
        <section>
          <div className="section-heading">
            <h2>Your puzzle</h2>
            <span>01</span>
          </div>
          <p className="panel-intro">Every word in the list is hidden exactly once.</p>
          {daily && (
            <DailyPanel
              game="words"
              date={today}
              details={`${level.label} · ${game.themeName}`}
              solved={solved}
            />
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
        {!daily && (
          <>
            <section className="settings words-theme">
              <Dropdown label="Theme" value={settings.theme} options={themeOptions} onChange={(theme) => update({ theme })} />
            </section>
            <button className="primary-button" onClick={startNew}>
              <TextSearch size={18} />
              New puzzle
              <ArrowRight size={18} />
            </button>
          </>
        )}
        <p className="solvable-note">
          <Check size={13} /> Each word appears exactly once.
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
            <div className="eyebrow">{daily ? "TODAY'S PUZZLE" : "A LITTLE SEARCH"}</div>
            <h2>{game.themeName}</h2>
            <p>
              Word Search · {level.label} · {level.description}
            </p>
          </div>
          <span className={`status-pill ${solved ? "solved" : "playing"}`}>
            <span />
            {solved ? "All found!" : "Puzzle in progress"}
          </span>
        </div>
        <div className="game-area">
          <div className="board-column">
            <WordsBoard
              key={game.seed}
              game={game}
              cursor={words.cursor}
              anchor={words.anchor}
              onCursor={words.setCursor}
              onAnchor={words.setAnchor}
              onSubmit={words.submit}
            />
            <ul className="word-list" aria-label="Words to find">
              {game.words.map((item, index) => {
                const order = game.found.indexOf(index);
                return (
                  <li key={item.word} className={order >= 0 ? `found c${order % BAND_COLORS}` : ""}>
                    <span aria-hidden="true" />
                    {item.word}
                    {order >= 0 && <span className="visually-hidden"> (found)</span>}
                  </li>
                );
              })}
            </ul>
            <div className="words-tools">
              <button type="button" className="tool-button" disabled={solved} onClick={words.hint}>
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
              <WholeWord size={18} />
              <strong>
                {game.found.length}
                <small>/{game.words.length}</small>
              </strong>
              <span>FOUND</span>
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
                All {game.words.length} words in {formatTime(game.elapsed)}.
                {daily ? " See you tomorrow!" : " Another?"}
              </span>
            </>
          ) : (
            <>
              <MousePointer2 size={16} />
              <span>
                {words.anchor !== null
                  ? "Now tap the last letter of the word (or the same letter to cancel)."
                  : "Drag across a word, or tap its first letter and then its last."}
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
