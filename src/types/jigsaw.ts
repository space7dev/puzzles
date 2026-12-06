import type { Difficulty } from "./session";
import type { SavedDaily } from "../lib/daily";

/**
 * One piece: where its square's top-left corner is, in board units (piece
 * widths, with the board's top-left at 0, 0). A placed piece is locked in
 * its home.
 */
export type JigsawPiece = { placed: boolean; x: number; y: number };

export type JigsawGameState = {
  difficulty: Difficulty;
  size: number;
  seed: number;
  pictureId: string;
  pictureName: string;
  /** Which layout the loose pieces are arranged for: tray beside the board (wide) or below it. */
  wide: boolean;
  /** Piece i belongs at row floor(i / size), column i % size. */
  pieces: JigsawPiece[];
  /**
   * Which group each piece is in: loose pieces fitted together share an id
   * and keep their places relative to each other. A piece on its own (and
   * every placed piece) has its own id.
   */
  groups: number[];
  /** Loose pieces from bottom to top of the pile. */
  order: number[];
  elapsed: number;
  hints: number;
  status: "playing" | "solved";
};

export type JigsawSettings = {
  difficulty: Difficulty;
  pictureId: string;
  sound: boolean;
  /** A faint copy of the picture on the board. */
  guide: boolean;
};

export type SavedJigsaw = {
  version: 1;
  settings: JigsawSettings;
  game?: JigsawGameState;
  /** The daily puzzle, kept apart so free play is never lost. */
  daily?: SavedDaily<JigsawGameState>;
};
