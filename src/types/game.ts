import type { ComponentType, LazyExoticComponent } from "react";
import type { LucideIcon } from "lucide-react";

export const GAME_IDS = ["slide", "jigsaw", "sudoku", "cages", "garden", "mines", "nonogram", "pipes", "dots", "bridges", "light", "sums", "words"] as const;
export type GameId = (typeof GAME_IDS)[number];
export type GameCategory = "Pictures" | "Logic" | "Spatial" | "Words";
export type GameProgress = "playing" | "solved" | undefined;

/** Props every game receives from the app shell. */
export type GameProps = {
  /** True while a shell-level dialog (e.g. How to play) is open. */
  keyboardBlocked: boolean;
  /** Play today's daily puzzle instead of free play. */
  daily: boolean;
};

/**
 * Everything the shell and home screen need to know about a game.
 * Only `Component` is loaded lazily; the rest stays small so the home
 * screen doesn't pull in any game's code.
 */
export type GameDefinition = {
  id: GameId;
  name: string;
  category: GameCategory;
  tagline: string;
  details: string;
  icon: LucideIcon;
  /** IndexedDB keys to read for progress, newest first. */
  saveKeys: readonly string[];
  /** The player guide in docs/guides (file name without .md). */
  guide: string;
  progress: (saved: unknown) => GameProgress;
  Component: LazyExoticComponent<ComponentType<GameProps>>;
  Help: ComponentType;
};

export type Route =
  | { page: "home" }
  | { page: "stats" }
  | { page: "growing" }
  | { page: "game"; id: GameId; daily: boolean };
