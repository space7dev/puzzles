import { lazy } from "react";
import { Calculator, Flag, Flower2, Grid2x2Check, Grid3X3, Lamp, Move, Network, Puzzle, Route as RouteIcon, Sigma, TextSearch, Waypoints } from "lucide-react";
import { SlideHelp } from "./slide/Help";
import { JigsawHelp } from "./jigsaw/Help";
import { SudokuHelp } from "./sudoku/Help";
import { CagesHelp } from "./cages/Help";
import { GardenHelp } from "./garden/Help";
import { MinesHelp } from "./mines/Help";
import { NonogramHelp } from "./nonogram/Help";
import { PipesHelp } from "./pipes/Help";
import { DotsHelp } from "./dots/Help";
import { BridgesHelp } from "./bridges/Help";
import { LightHelp } from "./light/Help";
import { SumsHelp } from "./sums/Help";
import { WordsHelp } from "./words/Help";
import type {
  GameDefinition,
  GameId,
  GameProgress,
  Route,
} from "../types/game";

const playingOrSolved = (status: unknown): GameProgress =>
  status === "playing" || status === "solved" ? status : undefined;

/**
 * The puzzle collection. To add a game: create src/games/<id>/ with a
 * default-exported component taking GameProps, then add an entry here.
 */
export const games: readonly GameDefinition[] = [
  {
    id: "slide",
    guide: "sliding-picture",
    name: "Sliding Picture",
    category: "Pictures",
    tagline: "Slide the tiles back into place to reveal your photo.",
    details: "3×3 to 6×6 · Your own pictures",
    icon: Move,
    saveKeys: ["game:slide", "game"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { puzzle?: { status?: unknown } } | undefined)?.puzzle
          ?.status,
      ),
    Component: lazy(() => import("./slide/SlideGame")),
    Help: SlideHelp,
  },
  {
    id: "jigsaw",
    guide: "jigsaw",
    name: "Jigsaw",
    category: "Pictures",
    tagline: "Fit the pieces together to put your photo back in one piece.",
    details: "16 to 64 pieces · Your own pictures",
    icon: Puzzle,
    saveKeys: ["game:jigsaw"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./jigsaw/JigsawGame")),
    Help: JigsawHelp,
  },
  {
    id: "sudoku",
    guide: "sudoku",
    name: "Sudoku",
    category: "Logic",
    tagline: "Fill the grid so every row, column and box holds 1 to 9.",
    details: "Easy to hard · No guessing needed",
    icon: Grid3X3,
    saveKeys: ["game:sudoku"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./sudoku/SudokuGame")),
    Help: SudokuHelp,
  },
  {
    id: "cages",
    guide: "math-cages",
    name: "Math Cages",
    category: "Logic",
    tagline: "Fill the grid so the numbers in every cage make its target.",
    details: "4×4 to 6×6 · No guessing needed",
    icon: Calculator,
    saveKeys: ["game:cages"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./cages/CagesGame")),
    Help: CagesHelp,
  },
  {
    id: "sums",
    guide: "cross-sums",
    name: "Cross Sums",
    category: "Logic",
    tagline: "Fill the runs with digits that add up to their clues, none twice in a run.",
    details: "5×5 to 8×8 · No guessing needed",
    icon: Sigma,
    saveKeys: ["game:sums"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./sums/SumsGame")),
    Help: SumsHelp,
  },
  {
    id: "garden",
    guide: "garden-plots",
    name: "Garden Plots",
    category: "Logic",
    tagline: "Plant one flower in every row, column and bed, with none touching.",
    details: "6×6 to 8×8 · No guessing needed",
    icon: Flower2,
    saveKeys: ["game:garden"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./garden/GardenGame")),
    Help: GardenHelp,
  },
  {
    id: "light",
    guide: "lamplight",
    name: "Lamplight",
    category: "Logic",
    tagline: "Place lamps until every square is lit, with no lamp shining on another.",
    details: "7×7 to 13×13 · No guessing needed",
    icon: Lamp,
    saveKeys: ["game:light"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./light/LightGame")),
    Help: LightHelp,
  },
  {
    id: "mines",
    guide: "mine-finder",
    name: "Mine Finder",
    category: "Logic",
    tagline: "Use the numbers to find every hidden mine without setting one off.",
    details: "First tap safe · No guessing needed",
    icon: Flag,
    saveKeys: ["game:mines"],
    progress: (saved) => {
      const status = (saved as { game?: { status?: unknown } } | undefined)?.game
        ?.status;
      return status === "won"
        ? "solved"
        : status === "playing" || status === "lost"
          ? "playing"
          : undefined;
    },
    Component: lazy(() => import("./mines/MinesGame")),
    Help: MinesHelp,
  },
  {
    id: "nonogram",
    guide: "nonogram",
    name: "Nonogram",
    category: "Pictures",
    tagline: "Fill cells to match the number clues and uncover a hidden picture.",
    details: "5×5 to 15×15 · From your photos too",
    icon: Grid2x2Check,
    saveKeys: ["game:nonogram"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./nonogram/NonogramGame")),
    Help: NonogramHelp,
  },
  {
    id: "pipes",
    guide: "pipe-connect",
    name: "Pipe Connect",
    category: "Spatial",
    tagline: "Turn the tiles until water flows from the spring to every pipe.",
    details: "5×5 to 9×9 · Any connection counts",
    icon: Waypoints,
    saveKeys: ["game:pipes"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./pipes/PipesGame")),
    Help: PipesHelp,
  },
  {
    id: "dots",
    guide: "link-the-dots",
    name: "Link the Dots",
    category: "Spatial",
    tagline: "Join every pair of matching dots, and fill the whole board doing it.",
    details: "5×5 to 9×9 · One answer per board",
    icon: RouteIcon,
    saveKeys: ["game:dots"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./dots/DotsGame")),
    Help: DotsHelp,
  },
  {
    id: "bridges",
    guide: "number-bridges",
    name: "Number Bridges",
    category: "Spatial",
    tagline: "Join the islands with bridges until each has its number, all in one network.",
    details: "7×7 to 12×12 · No guessing needed",
    icon: Network,
    saveKeys: ["game:bridges"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./bridges/BridgesGame")),
    Help: BridgesHelp,
  },
  {
    id: "words",
    guide: "word-search",
    name: "Word Search",
    category: "Words",
    tagline: "Find the themed words hidden across, down and diagonally.",
    details: "8 themes · Each word hidden once",
    icon: TextSearch,
    saveKeys: ["game:words"],
    progress: (saved) =>
      playingOrSolved(
        (saved as { game?: { status?: unknown } } | undefined)?.game?.status,
      ),
    Component: lazy(() => import("./words/WordsGame")),
    Help: WordsHelp,
  },
];

export const findGame = (id: GameId) => games.find((game) => game.id === id);

export function parseRoute(hash: string): Route {
  const [id, mode, ...rest] = hash.replace(/^#\/?/, "").split("/");
  if (id === "stats" && mode === undefined) return { page: "stats" };
  // "#/garden" is Garden Plots, so your own garden lives at "#/your-garden".
  if (id === "your-garden" && mode === undefined) return { page: "growing" };
  const daily = mode === "daily";
  if (rest.length || (mode !== undefined && !daily) || !games.some((game) => game.id === id))
    return { page: "home" };
  return { page: "game", id: id as GameId, daily };
}

export const gameHref = (id: GameId, daily = false) =>
  daily ? `#/${id}/daily` : `#/${id}`;
