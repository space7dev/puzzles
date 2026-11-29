import type { Difficulty } from "../../types/session";
import type { Rng } from "../../lib/rng";
export const solvedTiles = (size: number): number[] =>
  Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
export const isSolved = (tiles: number[]) =>
  tiles.every((tile, index) => tile === (index + 1) % tiles.length);
export function neighbors(index: number, size: number): number[] {
  return [
    index - size,
    index + size,
    ...(index % size > 0 ? [index - 1] : []),
    ...(index % size < size - 1 ? [index + 1] : []),
  ].filter((i) => i >= 0 && i < size * size);
}
export function moveTile(
  tiles: number[],
  index: number,
  size: number,
): number[] | null {
  const gap = tiles.indexOf(0);
  if (!neighbors(gap, size).includes(index)) return null;
  const next = [...tiles];
  [next[gap], next[index]] = [next[index], next[gap]];
  return next;
}
// Legal moves from the solved position preserve solvability for odd and even grids.
export function shuffleTiles(
  size: number,
  difficulty: Difficulty = "hard",
  rng: Rng = Math.random,
): number[] {
  let tiles = solvedTiles(size);
  let previousGap = -1;
  const steps =
    difficulty === "easy"
      ? size * 2
      : difficulty === "medium"
        ? size * size * 3
        : size * size * 35;
  for (let i = 0; i < steps; i++) {
    const gap = tiles.indexOf(0);
    const choices = neighbors(gap, size).filter(
      (index) => index !== previousGap,
    );
    tiles = moveTile(
      tiles,
      choices[Math.floor(rng() * choices.length)],
      size,
    )!;
    previousGap = gap;
  }
  return isSolved(tiles) ? moveTile(tiles, tiles.length - 2, size)! : tiles;
}
