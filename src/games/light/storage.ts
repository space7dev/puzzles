import { parseDaily } from "../../lib/daily";
import { LIGHT_LEVELS, WALL, WHITE, isFullSolution } from "./logic";
import type { Difficulty } from "../../types/session";
import type { LightGameState, LightMark, LightSettings, SavedLight } from "../../types/light";

export const LIGHT_SAVE_KEY = "game:light";
export const defaultLightSettings: LightSettings = { difficulty: "easy", sound: false };

const difficulties: readonly Difficulty[] = ["easy", "medium", "hard"];
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const isSquare = (value: unknown) => value === WHITE || value === WALL || (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 4);

/** A mark for every square: walls have none. */
export function areValidMarks(marks: unknown, board: number[]): marks is LightMark[] {
  return (
    Array.isArray(marks) &&
    marks.length === board.length &&
    marks.every((mark, cell) => (board[cell] === WHITE ? mark === 0 || mark === 1 || mark === 2 : mark === 0))
  );
}

/** Checks every field, so a damaged save can't break the board. */
export function parseLightGame(value: unknown): LightGameState | undefined {
  const game = value as LightGameState | undefined;
  if (!game || !difficulties.includes(game.difficulty)) return undefined;
  const n = LIGHT_LEVELS[game.difficulty].size;
  if (
    game.size !== n ||
    !isCount(game.seed) ||
    !Array.isArray(game.board) ||
    game.board.length !== n * n ||
    !game.board.every(isSquare) ||
    !Array.isArray(game.solution) ||
    !game.solution.every((cell, i) => i === 0 || cell > game.solution[i - 1]) ||
    !isFullSolution(game.board, n, game.solution) ||
    !["playing", "solved"].includes(game.status) ||
    !isCount(game.moves) ||
    !isCount(game.elapsed) ||
    !isCount(game.hints) ||
    !Array.isArray(game.history)
  )
    return undefined;
  // Damaged marks or undo steps are dropped rather than losing the puzzle.
  const valid = areValidMarks(game.marks, game.board);
  const marks: LightMark[] = valid ? game.marks : game.board.map(() => 0);
  const lamps = marks.flatMap((mark, cell) => (mark === 1 ? [cell] : []));
  const solved = lamps.length === game.solution.length && lamps.every((cell, i) => cell === game.solution[i]);
  return {
    difficulty: game.difficulty,
    size: n,
    seed: game.seed,
    board: game.board,
    solution: game.solution,
    marks,
    moves: game.moves,
    elapsed: game.elapsed,
    hints: game.hints,
    status: solved ? "solved" : "playing",
    history: game.history.every((step) => areValidMarks(step, game.board)) ? game.history : [],
  };
}

export function parseSavedLight(value: unknown): SavedLight {
  const saved = value as Partial<SavedLight> | undefined;
  if (saved?.version !== 1) return { version: 1, settings: { ...defaultLightSettings } };
  const settings = (saved.settings ?? {}) as Partial<LightSettings>;
  return {
    version: 1,
    settings: {
      difficulty: difficulties.includes(settings.difficulty as Difficulty)
        ? (settings.difficulty as Difficulty)
        : defaultLightSettings.difficulty,
      sound: typeof settings.sound === "boolean" ? settings.sound : defaultLightSettings.sound,
    },
    game: parseLightGame(saved.game),
    daily: parseDaily(saved.daily, parseLightGame),
  };
}
