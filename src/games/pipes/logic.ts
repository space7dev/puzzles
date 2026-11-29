import { createRng, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

/** Connection bits: up, right, down, left (clockwise order). */
export const UP = 1;
export const RIGHT = 2;
export const DOWN = 4;
export const LEFT = 8;
const DIRECTIONS = [UP, RIGHT, DOWN, LEFT] as const;
const OPPOSITE: Record<number, number> = { 1: 4, 2: 8, 4: 1, 8: 2 };

export const PIPE_SIZES: Record<Difficulty, number> = { easy: 5, medium: 7, hard: 9 };

/** Rotates a connection mask clockwise by `turns` quarter turns. */
export const rotateMask = (mask: number, turns: number) => {
  const t = ((turns % 4) + 4) % 4;
  return ((mask << t) | (mask >> (4 - t))) & 15;
};

/** The neighbouring cell in a direction, or -1 off the board. */
export function step(cell: number, direction: number, size: number): number {
  const row = Math.floor(cell / size);
  const col = cell % size;
  if (direction === UP) return row > 0 ? cell - size : -1;
  if (direction === DOWN) return row < size - 1 ? cell + size : -1;
  if (direction === LEFT) return col > 0 ? cell - 1 : -1;
  return col < size - 1 ? cell + 1 : -1;
}

/**
 * A random spanning tree over the grid (randomized Prim's), as a connection
 * mask per cell. Prim's grows from many frontier points, which gives lots of
 * short branches: more junctions to think about than a winding maze.
 */
export function generateNetwork(size: number, rng: Rng, source: number): number[] {
  const pipes = Array(size * size).fill(0);
  const inTree = Array(size * size).fill(false);
  inTree[source] = true;
  const frontier: [number, number][] = [];
  const addEdges = (cell: number) => {
    for (const d of DIRECTIONS) {
      const next = step(cell, d, size);
      if (next >= 0 && !inTree[next]) frontier.push([cell, d]);
    }
  };
  addEdges(source);
  while (frontier.length) {
    const index = Math.floor(rng() * frontier.length);
    const [cell, d] = frontier[index];
    frontier[index] = frontier[frontier.length - 1];
    frontier.pop();
    const next = step(cell, d, size);
    if (inTree[next]) continue;
    pipes[cell] |= d;
    pipes[next] |= OPPOSITE[d];
    inTree[next] = true;
    addEdges(next);
  }
  return pipes;
}

/** Current connections of every cell after rotation. */
export const currentMasks = (pipes: number[], rotations: number[]) =>
  pipes.map((mask, cell) => rotateMask(mask, rotations[cell]));

/** Cells reached by water from the source through matching connections. */
export function connectedFrom(masks: number[], size: number, source: number): Set<number> {
  const reached = new Set([source]);
  const stack = [source];
  while (stack.length) {
    const cell = stack.pop()!;
    for (const d of DIRECTIONS) {
      if (!(masks[cell] & d)) continue;
      const next = step(cell, d, size);
      if (next >= 0 && masks[next] & OPPOSITE[d] && !reached.has(next)) {
        reached.add(next);
        stack.push(next);
      }
    }
  }
  return reached;
}

/** True when every pipe end meets another pipe end. */
export function hasNoLeaks(masks: number[], size: number): boolean {
  return masks.every((mask, cell) =>
    DIRECTIONS.every((d) => {
      if (!(mask & d)) return true;
      const next = step(cell, d, size);
      return next >= 0 && Boolean(masks[next] & OPPOSITE[d]);
    }),
  );
}

/**
 * Solved when water reaches every cell and nothing leaks. With a tree's
 * worth of pipe ends that is exactly a tree, so any arrangement that does
 * this counts, not only the generated one.
 */
export const isConnected = (masks: number[], size: number, source: number) =>
  hasNoLeaks(masks, size) && connectedFrom(masks, size, source).size === masks.length;

/** Distinct orientations a piece has (straights 2, crosses 1, others 4). */
export function distinctTurns(mask: number): number {
  for (let t = 1; t < 4; t++) if (rotateMask(mask, t) === mask) return t;
  return 4;
}

export type PipesPuzzle = { pipes: number[]; rotations: number[]; source: number };

/** A network plus random rotations, never already solved. */
export function generatePipes(size: number, seed: number): PipesPuzzle {
  const rng = createRng(seed);
  const source = Math.floor((size * size) / 2);
  const pipes = generateNetwork(size, rng, source);
  for (;;) {
    const rotations = pipes.map(() => Math.floor(rng() * 4));
    if (!isConnected(currentMasks(pipes, rotations), size, source))
      return { pipes, rotations, source };
  }
}
