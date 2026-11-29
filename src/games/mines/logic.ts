import { createRng, shuffled } from "../../lib/rng";
import type { Difficulty } from "../../types/session";

export type MinesConfig = { size: number; mines: number };

export const MINES_LEVELS: Record<Difficulty, MinesConfig> = {
  easy: { size: 9, mines: 10 },
  medium: { size: 12, mines: 24 },
  hard: { size: 14, mines: 38 },
};

/** The up-to-8 cells touching `cell` on a size×size board. */
export function neighbors(cell: number, size: number): number[] {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const r = row + dr;
      const c = col + dc;
      if ((dr || dc) && r >= 0 && r < size && c >= 0 && c < size)
        result.push(r * size + c);
    }
  return result;
}

/** Number of adjacent mines for every cell. */
export function adjacentCounts(mines: boolean[], size: number): number[] {
  return mines.map((_, cell) =>
    neighbors(cell, size).reduce((sum, n) => sum + (mines[n] ? 1 : 0), 0),
  );
}

/**
 * Reveals `start`, spreading through cells with no adjacent mines.
 * Flagged cells are never revealed. Mutates and returns `revealed`.
 */
export function floodReveal(
  revealed: boolean[],
  start: number,
  counts: number[],
  size: number,
  flagged?: boolean[],
): boolean[] {
  const stack = [start];
  while (stack.length) {
    const cell = stack.pop()!;
    if (revealed[cell] || flagged?.[cell]) continue;
    revealed[cell] = true;
    if (counts[cell] === 0)
      for (const n of neighbors(cell, size))
        if (!revealed[n]) stack.push(n);
  }
  return revealed;
}

/**
 * Plays the board like a careful person, starting by opening `first`:
 * - a number whose mines are all found → its other neighbours are safe;
 * - a number with exactly as many hidden neighbours as missing mines → mines;
 * - subset rule: if one number's hidden neighbours contain another's, the
 *   difference holds the difference in mines;
 * - the total mine count, once few cells are left.
 * Returns true if every safe cell gets revealed without guessing.
 */
export function solvesWithoutGuessing(
  mines: boolean[],
  size: number,
  first: number,
): boolean {
  const total = mines.filter(Boolean).length;
  const counts = adjacentCounts(mines, size);
  const revealed = floodReveal(Array(mines.length).fill(false), first, counts, size);
  const known = Array<boolean>(mines.length).fill(false); // deduced mines
  if (mines[first]) return false;

  const reveal = (cells: number[]) => {
    for (const cell of cells) {
      if (mines[cell]) throw new Error("Solver deduced a mine as safe");
      floodReveal(revealed, cell, counts, size);
    }
  };

  for (;;) {
    const safe = new Set<number>();
    const found = new Set<number>();
    type Constraint = { cells: number[]; need: number };
    const constraints: Constraint[] = [];
    for (let cell = 0; cell < mines.length; cell++) {
      if (!revealed[cell] || counts[cell] === 0) continue;
      const hidden: number[] = [];
      let flaggedAround = 0;
      for (const n of neighbors(cell, size)) {
        if (known[n]) flaggedAround++;
        else if (!revealed[n]) hidden.push(n);
      }
      if (!hidden.length) continue;
      const need = counts[cell] - flaggedAround;
      if (need === 0) hidden.forEach((n) => safe.add(n));
      else if (need === hidden.length) hidden.forEach((n) => found.add(n));
      else constraints.push({ cells: hidden, need });
    }

    if (!safe.size && !found.size)
      for (const a of constraints) {
        const inA = new Set(a.cells);
        for (const b of constraints) {
          if (a === b || b.cells.length <= a.cells.length) continue;
          if (!a.cells.every((c) => b.cells.includes(c))) continue;
          const rest = b.cells.filter((c) => !inA.has(c));
          const need = b.need - a.need;
          if (need === 0) rest.forEach((c) => safe.add(c));
          else if (need === rest.length) rest.forEach((c) => found.add(c));
        }
      }

    if (!safe.size && !found.size) {
      const hidden = mines
        .map((_, cell) => cell)
        .filter((cell) => !revealed[cell] && !known[cell]);
      const left = total - known.filter(Boolean).length;
      if (left === 0) hidden.forEach((c) => safe.add(c));
      else if (left === hidden.length) hidden.forEach((c) => found.add(c));
    }

    if (!safe.size && !found.size) break;
    found.forEach((cell) => (known[cell] = true));
    reveal([...safe]);
  }
  return mines.every((mine, cell) => mine || revealed[cell]);
}

/**
 * Places mines after the first tap so that the first tap opens an area
 * (its neighbours are mine-free) and the whole board can be cleared by
 * logic alone. Deterministic for a given seed and first cell.
 */
export function generateMines(
  { size, mines: count }: MinesConfig,
  first: number,
  seed: number,
): boolean[] {
  const rng = createRng(seed);
  const cells = size * size;
  const keepClear = new Set([first, ...neighbors(first, size)]);
  const allowed = [...Array(cells).keys()].filter((c) => !keepClear.has(c));
  let layout: boolean[] = [];
  for (let attempt = 0; attempt < 2000; attempt++) {
    layout = Array(cells).fill(false);
    for (const cell of shuffled(allowed, rng).slice(0, count)) layout[cell] = true;
    if (solvesWithoutGuessing(layout, size, first)) return layout;
  }
  return layout;
}
