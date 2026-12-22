import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BarChart3, BookOpen, CalendarDays, ChevronLeft, Puzzle, Settings2, Shuffle, Sprout } from "lucide-react";
import { GameHub } from "./components/GameHub";
import { StatsPage } from "./components/StatsPage";
import { GardenPage } from "./components/GardenPage";
import { HelpModal } from "./components/HelpModal";
import { GuideModal } from "./components/GuideModal";
import { GUIDE_INDEX } from "./lib/guides";
import { HubHelp } from "./components/HubHelp";
import { GAME_HUES, GameArt, hueStyle } from "./components/GameArt";
import { GardenBackdrop } from "./components/GardenBackdrop";
import { GardenEffectsToggle } from "./components/GardenEffectsToggle";
import { gardenEffectsOn, subscribeGardenEffects } from "./lib/gardenEffects";
import { InstallButton } from "./components/InstallButton";
import { ThemeToggle } from "./components/ThemeToggle";
import { findGame, gameHref } from "./games/registry";
import { useHashRoute } from "./hooks/useHashRoute";

/** Screens where a game's settings open as a sheet (as in fit.css). */
const COMPACT = "(max-width: 760px), (max-width: 1000px) and (orientation: portrait)";

/** App shell: header, routing between the home screen and each game. */
export default function App() {
  const route = useHashRoute();
  /** Off: no 3D backdrop at all (its scene and graphics memory are let go). */
  const gardenEffects = useSyncExternalStore(subscribeGardenEffects, gardenEffectsOn);
  const game = route.page === "game" ? findGame(route.id) : undefined;
  const daily = route.page === "game" && route.daily;
  const [help, setHelp] = useState(false);
  /** The open player guide, if any. */
  const [guide, setGuide] = useState<string | null>(null);
  /** Phones only: the game's settings open as a sheet over the board. */
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.title = game
      ? `${daily ? "Daily " : ""}${game.name} — Piece by Piece`
      : route.page === "stats"
        ? "Your stats — Piece by Piece"
        : route.page === "growing"
          ? "Your garden — Piece by Piece"
          : "Piece by Piece — Calm puzzles";
    setHelp(false);
    setGuide(null);
    setSettingsOpen(false);
  }, [game, daily, route.page]);

  // The sheet only exists on phones and upright tablets; close it if the screen changes.
  useEffect(() => {
    const compact = window.matchMedia(COMPACT);
    const close = () => !compact.matches && setSettingsOpen(false);
    compact.addEventListener("change", close);
    return () => compact.removeEventListener("change", close);
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;
    doneButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSettings();
    };
    // Starting a new puzzle from the sheet goes straight back to the board.
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest(".control-panel .primary-button"))
        setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [settingsOpen]);

  function closeSettings() {
    setSettingsOpen(false);
    settingsButton.current?.focus();
  }

  const page = game ? "game" : route.page === "stats" || route.page === "growing" ? route.page : "home";

  const Help = game?.Help ?? HubHelp;
  return (
    <div
      className={`app-shell page-${page}${settingsOpen ? " settings-open" : ""}`}
      style={game ? hueStyle(game.id) : undefined}
    >
      {gardenEffects && <GardenBackdrop hue={game ? GAME_HUES[game.id] : undefined} calm={page === "game"} />}
      <header>
        <a className="brand" href="#/">
          <span className="brand-icon">
            <Puzzle size={23} />
          </span>
          piece<span className="brand-light">by</span>piece
        </a>
        <div className="header-right">
          <span>A small pause. A satisfying puzzle.</span>
          <a className="header-link" href="#/stats" aria-label="Stats">
            <BarChart3 size={16} /> <span className="nav-long">Stats</span>
          </a>
          <a className="header-link" href="#/your-garden" aria-label="Your garden">
            <Sprout size={16} /> <span className="nav-long">Garden</span>
          </a>
          <InstallButton />
          <GardenEffectsToggle />
          <ThemeToggle />
          <button className="help-button" aria-label="How to play" onClick={() => setHelp(true)}>
            <span className="nav-long">How to play</span> <span aria-hidden="true">?</span>
          </button>
        </div>
      </header>
      <main>
        {game ? (
          <>
            <nav className="game-nav" aria-label="Puzzle navigation">
              <div className="game-nav-start">
                {/* Phones show shorter words; the full names stay as the labels. */}
                <a href="#/" aria-label="All puzzles">
                  <ChevronLeft size={15} /> <span className="nav-long">All puzzles</span>
                  <span className="nav-short">All</span>
                </a>
                <button
                  type="button"
                  className="guide-button"
                  aria-label="Guide"
                  onClick={() => setGuide(game.guide)}
                >
                  <BookOpen size={14} /> <span className="nav-long">Guide</span>
                </button>
                <span className="game-badge" aria-hidden="true">
                  <span className="game-badge-art game-card-art">
                    <GameArt id={game.id} />
                  </span>
                  <span>
                    <strong>{game.name}</strong>
                    <small>{game.category}</small>
                  </span>
                </span>
              </div>
              <div className="mode-switch play-mode" aria-label="Puzzle type">
                <a
                  href={gameHref(game.id)}
                  aria-label="Free play"
                  aria-current={daily ? undefined : "page"}
                >
                  <Shuffle size={14} /> <span className="nav-long">Free play</span>
                  <span className="nav-short">Free</span>
                </a>
                <a
                  href={gameHref(game.id, true)}
                  aria-label="Today's puzzle"
                  aria-current={daily ? "page" : undefined}
                >
                  <CalendarDays size={14} /> <span className="nav-long">Today's puzzle</span>
                  <span className="nav-short">Today</span>
                </a>
              </div>
              <button
                ref={settingsButton}
                type="button"
                className="settings-button"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(true)}
              >
                <Settings2 size={15} /> Settings
              </button>
            </nav>
            <Suspense
              fallback={
                <div className="game-loading" role="status">
                  Getting your puzzle ready…
                </div>
              }
            >
              <game.Component
                key={`${game.id}:${daily}`}
                keyboardBlocked={help || guide !== null || settingsOpen}
                daily={daily}
              />
            </Suspense>
          </>
        ) : route.page === "stats" ? (
          <StatsPage />
        ) : route.page === "growing" ? (
          <GardenPage />
        ) : (
          <GameHub onGuide={() => setGuide(GUIDE_INDEX)} />
        )}
      </main>
      {settingsOpen && (
        <>
          <div className="settings-scrim" onClick={closeSettings} />
          <div className="settings-bar">
            <strong>{game?.name} settings</strong>
            <button ref={doneButton} type="button" className="primary-button" onClick={closeSettings}>
              Done
            </button>
          </div>
        </>
      )}
      {help && (
        <HelpModal
          onClose={() => setHelp(false)}
          guideLabel={game ? "Read the full guide" : "Read the puzzle guides"}
          onGuide={() => {
            setHelp(false);
            setGuide(game?.guide ?? GUIDE_INDEX);
          }}
        >
          <Help />
        </HelpModal>
      )}
      {guide && <GuideModal key={guide} guide={guide} onClose={() => setGuide(null)} />}
    </div>
  );
}
