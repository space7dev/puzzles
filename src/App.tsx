import { Suspense, useEffect, useState } from "react";
import { BookOpen, CalendarDays, ChevronLeft, Heart, Puzzle, Shuffle } from "lucide-react";
import { GameHub } from "./components/GameHub";
import { StatsPage } from "./components/StatsPage";
import { HelpModal } from "./components/HelpModal";
import { GuideModal } from "./components/GuideModal";
import { GUIDE_INDEX } from "./lib/guides";
import { HubHelp } from "./components/HubHelp";
import { InstallButton } from "./components/InstallButton";
import { ThemeToggle } from "./components/ThemeToggle";
import { findGame, gameHref } from "./games/registry";
import { useHashRoute } from "./hooks/useHashRoute";

/** App shell: header, routing between the home screen and each game. */
export default function App() {
  const route = useHashRoute();
  const game = route.page === "game" ? findGame(route.id) : undefined;
  const daily = route.page === "game" && route.daily;
  const [help, setHelp] = useState(false);
  /** The open player guide, if any. */
  const [guide, setGuide] = useState<string | null>(null);

  useEffect(() => {
    document.title = game
      ? `${daily ? "Daily " : ""}${game.name} — Piece by Piece`
      : route.page === "stats"
        ? "Your stats — Piece by Piece"
        : "Piece by Piece — Calm puzzles";
    setHelp(false);
    setGuide(null);
    window.scrollTo(0, 0);
  }, [game, daily, route.page]);

  const Help = game?.Help ?? HubHelp;
  return (
    <div className="app-shell">
      <header>
        <a className="brand" href="#/">
          <span className="brand-icon">
            <Puzzle size={23} />
          </span>
          piece<span className="brand-light">by</span>piece
          <span className="brand-dot">.</span>
        </a>
        <div className="header-right">
          <span>A small pause. A satisfying puzzle.</span>
          <InstallButton />
          <ThemeToggle />
          <button className="help-button" onClick={() => setHelp(true)}>
            How to play <span>?</span>
          </button>
        </div>
      </header>
      <main>
        {game ? (
          <>
            <nav className="game-nav" aria-label="Puzzle navigation">
              <div className="game-nav-start">
                <a href="#/">
                  <ChevronLeft size={15} /> All puzzles
                </a>
                <button type="button" className="guide-button" onClick={() => setGuide(game.guide)}>
                  <BookOpen size={14} /> Guide
                </button>
              </div>
              <div className="mode-switch play-mode" aria-label="Puzzle type">
                <a
                  href={gameHref(game.id)}
                  aria-current={daily ? undefined : "page"}
                >
                  <Shuffle size={14} /> Free play
                </a>
                <a
                  href={gameHref(game.id, true)}
                  aria-current={daily ? "page" : undefined}
                >
                  <CalendarDays size={14} /> Today's puzzle
                </a>
              </div>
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
                keyboardBlocked={help || guide !== null}
                daily={daily}
              />
            </Suspense>
          </>
        ) : route.page === "stats" ? (
          <StatsPage />
        ) : (
          <GameHub />
        )}
        <div className="bottom-note">
          <span className="note-star">✳</span>
          <span>No rush. No pressure. Just the next piece.</span>
          <span className="note-line" />
          <span>MADE FOR YOUR MOMENT OF CALM</span>
        </div>
      </main>
      <footer>
        <span>A fresh perspective, one piece at a time.</span>
        <span>
          Made for curious minds <Heart size={13} />
        </span>
      </footer>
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
