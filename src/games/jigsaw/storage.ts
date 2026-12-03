import { parseDaily } from "../../lib/daily";
import { JIGSAW_LEVELS, layoutFor } from "./logic";
import type { Difficulty } from "../../types/session";
import type { JigsawGameState, JigsawPiece, JigsawSettings, SavedJigsaw } from "../../types/jigsaw";

export const JIGSAW_SAVE_KEY = "game:jigsaw";
export const defaultJigsawSettings: JigsawSettings = {
  difficulty: "easy",
  pictureId: "",
  sound: false,
  guide: true,
};

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const inRange = (value: unknown, low: number, high: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= low && value <= high;

/** A piece is usable if it's within the play area; placed pieces always sit at home. */
function parsePiece(value: unknown, index: number, n: number, wide: boolean): JigsawPiece | undefined {
  const piece = value as JigsawPiece | undefined;
  if (!piece || typeof piece.placed !== "boolean") return undefined;
  if (piece.placed) return { placed: true, x: index % n, y: Math.floor(index / n) };
  const { view } = layoutFor(n, wide);
  if (inRange(piece.x, view.x, view.x + view.w - 1) && inRange(piece.y, view.y, view.y + view.h - 1))
    return { placed: false, x: piece.x, y: piece.y };
  return undefined;
}

/** Checks every field, so a damaged save can't break the board. */
export function parseJigsawGame(value: unknown): JigsawGameState | undefined {
  const game = value as JigsawGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const n = JIGSAW_LEVELS[game.difficulty];
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    typeof game.pictureId !== "string" ||
    !game.pictureId ||
    typeof game.pictureName !== "string" ||
    typeof game.wide !== "boolean" ||
    !Array.isArray(game.pieces) ||
    game.pieces.length !== n * n ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints)
  )
    return undefined;
  const pieces = game.pieces.map((piece, i) => parsePiece(piece, i, n, game.wide));
  if (!pieces.every(Boolean)) return undefined;
  const valid = pieces as JigsawPiece[];
  // A damaged stacking order is rebuilt rather than losing the puzzle.
  const order =
    Array.isArray(game.order) &&
    game.order.length === n * n &&
    new Set(game.order).size === n * n &&
    game.order.every((i) => Number.isInteger(i) && i >= 0 && i < n * n)
      ? game.order
      : valid.map((_, i) => i);
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    pictureId: game.pictureId,
    pictureName: game.pictureName,
    wide: game.wide,
    pieces: valid,
    order,
    elapsed: game.elapsed,
    hints: game.hints,
    status: valid.every((piece) => piece.placed) ? "solved" : "playing",
  };
}

export function parseSavedJigsaw(value: unknown): SavedJigsaw {
  const saved = value as Partial<SavedJigsaw> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultJigsawSettings } };
  const settings = (saved.settings ?? {}) as Partial<JigsawSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultJigsawSettings.difficulty,
      pictureId: typeof settings.pictureId === "string" ? settings.pictureId : "",
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultJigsawSettings.sound,
      guide: typeof settings.guide === "boolean" ? settings.guide : defaultJigsawSettings.guide,
    },
    game: parseJigsawGame(saved.game),
    daily: parseDaily(saved.daily, parseJigsawGame),
  };
}
