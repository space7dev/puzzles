import { around, blockedBy, colOf, generateGarden, rowOf } from "./logic";
import type { Difficulty } from "../../types/session";
import type { GardenGameState, GardenMark } from "../../types/garden";

/** Pure state transitions for Garden Plots; the React hook wraps these. */

export const HISTORY_LIMIT = 200;
export const EMPTY: GardenMark = 0;
export const CROSS: GardenMark = 1;
export const FLOWER: GardenMark = 2;

export function newGarden(difficulty: Difficulty, seed: number): GardenGameState {
  const { size, beds, solution } = generateGarden(difficulty, seed);
  return {
    difficulty,
    size,
    seed,
    beds,
    solution,
    marks: Array(size * size).fill(EMPTY),
    moves: 0,
    elapsed: 0,
    hints: 0,
    status: "playing",
    history: [],
  };
}

export const flowersOf = (game: GardenGameState) =>
  game.marks.flatMap((mark, cell) => (mark === FLOWER ? [cell] : []));

const isSolved = (game: GardenGameState, marks: GardenMark[]) =>
  game.solution.every((cell) => marks[cell] === FLOWER) &&
  marks.filter((mark) => mark === FLOWER).length === game.size;

/** Applies new marks as one undoable step. */
function commit(game: GardenGameState, marks: GardenMark[], extra: Partial<GardenGameState> = {}): GardenGameState {
  return {
    ...game,
    ...extra,
    marks,
    moves: game.moves + 1,
    history: [...game.history.slice(-(HISTORY_LIMIT - 1)), game.marks],
    status: isSolved(game, marks) ? "solved" : "playing",
  };
}

/** Tap: empty → cross → flower → empty. */
export function cycle(game: GardenGameState, cell: number): GardenGameState {
  if (game.status !== "playing" || cell < 0 || cell >= game.marks.length) return game;
  const marks = [...game.marks];
  marks[cell] = ((marks[cell] + 1) % 3) as GardenMark;
  return commit(game, marks);
}

/** Sets one mark (keyboard X, F or Delete); setting the same mark again clears it. */
export function setMark(game: GardenGameState, cell: number, mark: GardenMark): GardenGameState {
  if (game.status !== "playing" || cell < 0 || cell >= game.marks.length) return game;
  const marks = [...game.marks];
  marks[cell] = marks[cell] === mark ? EMPTY : mark;
  if (marks[cell] === game.marks[cell]) return game;
  return commit(game, marks);
}

/** A drag: crosses every empty cell it passed over, as one undo step. */
export function crossCells(game: GardenGameState, cells: number[]): GardenGameState {
  if (game.status !== "playing") return game;
  const marks = [...game.marks];
  let changed = false;
  for (const cell of cells)
    if (marks[cell] === EMPTY) {
      marks[cell] = CROSS;
      changed = true;
    }
  return changed ? commit(game, marks) : game;
}

export function clearMarks(game: GardenGameState): GardenGameState {
  if (game.status !== "playing" || game.marks.every((mark) => mark === EMPTY)) return game;
  return commit(game, Array(game.marks.length).fill(EMPTY));
}

export function undo(game: GardenGameState): GardenGameState {
  if (game.status !== "playing" || !game.history.length) return game;
  return {
    ...game,
    marks: game.history[game.history.length - 1],
    history: game.history.slice(0, -1),
    moves: game.moves + 1,
  };
}

/** Flowers that break a rule: two in a row, column or bed, or touching. */
export function conflicts(game: GardenGameState): Set<number> {
  const n = game.size;
  const flowers = flowersOf(game);
  const bad = new Set<number>();
  for (const a of flowers)
    for (const b of flowers) {
      if (a >= b) continue;
      if (
        rowOf(a, n) === rowOf(b, n) ||
        colOf(a, n) === colOf(b, n) ||
        game.beds[a] === game.beds[b] ||
        around(a, n).includes(b)
      ) {
        bad.add(a);
        bad.add(b);
      }
    }
  return bad;
}

/** Empty cells that a planted flower already rules out (the "show blocked" helper). */
export function blockedCells(game: GardenGameState): Set<number> {
  const out = new Set<number>();
  for (const flower of flowersOf(game))
    for (const cell of blockedBy(flower, game.beds, game.size)) if (game.marks[cell] === EMPTY) out.add(cell);
  return out;
}

/**
 * What a hint does, most useful first: take back a flower that's wrong,
 * clear a cross that covers a flower's spot, or plant the flower in the bed
 * with the fewest cells still open.
 */
export function hintFor(game: GardenGameState): { cell: number; mark: GardenMark } | null {
  if (game.status !== "playing") return null;
  const answer = new Set(game.solution);
  const wrong = flowersOf(game).find((cell) => !answer.has(cell));
  if (wrong !== undefined) return { cell: wrong, mark: CROSS };
  const covered = game.solution.find((cell) => game.marks[cell] === CROSS);
  if (covered !== undefined) return { cell: covered, mark: EMPTY };
  const blocked = blockedCells(game);
  let best: number | null = null;
  let fewest = Infinity;
  for (const cell of game.solution) {
    if (game.marks[cell] === FLOWER) continue;
    const bed = game.beds[cell];
    const open = game.beds.filter((b, i) => b === bed && game.marks[i] === EMPTY && !blocked.has(i)).length;
    if (open < fewest) {
      fewest = open;
      best = cell;
    }
  }
  return best === null ? null : { cell: best, mark: FLOWER };
}

export function applyHint(game: GardenGameState): GardenGameState {
  const hint = hintFor(game);
  if (!hint) return game;
  const marks = [...game.marks];
  marks[hint.cell] = hint.mark;
  return commit(game, marks, { hints: game.hints + 1 });
}

export const tick = (game: GardenGameState): GardenGameState =>
  game.status === "playing" ? { ...game, elapsed: game.elapsed + 1 } : game;
