import { createRng, type Rng } from "../../lib/rng";
import type { Difficulty } from "../../types/session";
import type { BridgesIsland } from "../../types/bridges";

/**
 * Number Bridges: islands on a grid each show a number. Join them with
 * straight bridges along rows and columns, one or two between a pair, so
 * that every island has exactly its number of bridges, no bridges cross,
 * and every island is connected to every other.
 */

/** Board size, and how many islands it may have. */
export const BRIDGES_LEVELS: Record<Difficulty, { size: number; islands: [number, number] }> = {
  easy: { size: 7, islands: [8, 12] },
  medium: { size: 9, islands: [14, 20] },
  hard: { size: 12, islands: [24, 34] },
};
/** The most bridges between one pair of islands. */
export const MAX_BRIDGES = 2;

export type Island = BridgesIsland;

/**
 * Two islands that can see each other along a row or column, with no island
 * between: the only places a bridge can go. `a` and `b` index the islands
 * list (a < b); `cells` are the squares in between.
 */
export type Link = { a: number; b: number; horizontal: boolean; cells: number[] };

export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;

/** Every pair of islands that see each other (islands sorted by cell). */
export function linksOf(islands: readonly { cell: number }[], n: number): Link[] {
  const at = new Map(islands.map((island, i) => [island.cell, i]));
  const links: Link[] = [];
  islands.forEach(({ cell }, a) => {
    for (const horizontal of [true, false]) {
      const cells: number[] = [];
      let r = rowOf(cell, n);
      let c = colOf(cell, n);
      for (;;) {
        if (horizontal) c++;
        else r++;
        if (r >= n || c >= n) break;
        const next = r * n + c;
        const b = at.get(next);
        if (b !== undefined) {
          links.push({ a, b, horizontal, cells });
          break;
        }
        cells.push(next);
      }
    }
  });
  return links;
}

/** For each link, the links that cross it (they share a square). */
export function crossingsOf(links: readonly Link[]): number[][] {
  const across = new Map<number, number>();
  links.forEach((link, i) => link.horizontal && link.cells.forEach((cell) => across.set(cell, i)));
  const out = links.map(() => [] as number[]);
  links.forEach((link, i) => {
    if (link.horizontal) return;
    for (const cell of link.cells) {
      const h = across.get(cell);
      if (h !== undefined) {
        out[i].push(h);
        out[h].push(i);
      }
    }
  });
  return out;
}

/** For each island, the links that touch it. */
export function linksAt(count: number, links: readonly Link[]): number[][] {
  const out = Array.from({ length: count }, () => [] as number[]);
  links.forEach(({ a, b }, i) => {
    out[a].push(i);
    out[b].push(i);
  });
  return out;
}

/** True when the bridges (with any count above zero) join every island into one group. */
export function isConnected(islandCount: number, links: readonly Link[], bridges: readonly number[]): boolean {
  if (islandCount === 0) return true;
  const parent = [...Array(islandCount).keys()];
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  let groups = islandCount;
  links.forEach(({ a, b }, i) => {
    if (!bridges[i]) return;
    const [x, y] = [find(a), find(b)];
    if (x !== y) {
      parent[x] = y;
      groups--;
    }
  });
  return groups === 1;
}

/** Bridges at each island. */
export const bridgeCounts = (islandCount: number, links: readonly Link[], bridges: readonly number[]) => {
  const out = Array<number>(islandCount).fill(0);
  links.forEach(({ a, b }, i) => {
    out[a] += bridges[i] ?? 0;
    out[b] += bridges[i] ?? 0;
  });
  return out;
};

/** True when no two crossing links both have bridges. */
export function noCrossings(links: readonly Link[], bridges: readonly number[]): boolean {
  const cross = crossingsOf(links);
  return bridges.every((value, i) => !value || cross[i].every((j) => !bridges[j]));
}

/** True when `bridges` (one count per link) is a full answer. */
export function isFullSolution(islands: readonly Island[], n: number, bridges: readonly number[]): boolean {
  const links = linksOf(islands, n);
  if (bridges.length !== links.length) return false;
  if (!bridges.every((value) => Number.isInteger(value) && value >= 0 && value <= MAX_BRIDGES)) return false;
  const counts = bridgeCounts(islands.length, links, bridges);
  return (
    islands.every((island, i) => counts[i] === island.count) &&
    noCrossings(links, bridges) &&
    isConnected(islands.length, links, bridges)
  );
}

export type BridgesSolve = {
  solutions: number;
  /** False when the search gave up before it was sure. */
  complete: boolean;
  /** The answers found, one bridge count per link. */
  found: number[][];
  /** True when plain deduction wasn't enough and the search had to try a value. */
  guessed: boolean;
};

/**
 * Counts answers, stopping at `limit`. Each link keeps a range of possible
 * bridge counts, narrowed by the same reasoning a person uses:
 *
 * - an island's number, against what its links can still carry (an 8 needs
 *   double bridges everywhere; a 3 with two links needs at least one on each);
 * - a bridge rules out every link it crosses;
 * - the islands must all stay connected, so no group may close itself off
 *   from the rest (two 1s can't be joined to each other, unless they are
 *   the only islands).
 *
 * Only when that runs dry does it try a value and search, which sets `guessed`.
 */
export function solveBridges(islands: readonly Island[], n: number, limit = 2, budget = 100_000): BridgesSolve {
  const N = islands.length;
  const links = linksOf(islands, n);
  const L = links.length;
  const cross = crossingsOf(links);
  const at = linksAt(N, links);
  const need = islands.map((island) => island.count);
  const found: number[][] = [];
  let solutions = 0;
  let steps = 0;
  let gaveUp = false;
  let guessed = false;
  const parent = new Int32Array(N);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const join = (x: number, y: number) => {
    const [p, q] = [find(x), find(y)];
    if (p === q) return false;
    parent[p] = q;
    return true;
  };

  /** Connection rules. Returns false on a contradiction, otherwise whether anything changed. */
  function connect(lo: Int8Array, hi: Int8Array): boolean | "changed" {
    if (N <= 1) return true;
    // Everything must still be reachable through links that could carry a bridge.
    for (let i = 0; i < N; i++) parent[i] = i;
    let groups = N;
    for (let e = 0; e < L; e++) if (hi[e] > 0 && join(links[e].a, links[e].b)) groups--;
    if (groups > 1) return false;
    // Groups already joined by bridges, and how many more bridges each could take.
    for (let i = 0; i < N; i++) parent[i] = i;
    for (let e = 0; e < L; e++) if (lo[e] > 0) join(links[e].a, links[e].b);
    const size = new Int32Array(N);
    const room = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      let placed = 0;
      for (const e of at[i]) placed += lo[e];
      const g = find(i);
      size[g]++;
      room[g] += need[i] - placed;
    }
    for (let i = 0; i < N; i++) if (find(i) === i && room[i] === 0 && size[i] < N) return false;
    // A link that would close two groups off from the rest can't carry that many bridges.
    let changed = false;
    for (let e = 0; e < L; e++) {
      if (lo[e] > 0 || hi[e] === 0) continue;
      const [p, q] = [find(links[e].a), find(links[e].b)];
      if (p === q || size[p] + size[q] >= N) continue;
      const left = room[p] + room[q];
      let top = hi[e];
      while (top > 0 && left - 2 * top === 0) top--;
      if (top !== hi[e]) {
        hi[e] = top;
        changed = true;
      }
    }
    return changed ? "changed" : true;
  }

  function propagate(lo: Int8Array, hi: Int8Array): boolean {
    for (let round = 0; ; round++) {
      let changed = false;
      for (let i = 0; i < N; i++) {
        let sLo = 0;
        let sHi = 0;
        for (const e of at[i]) {
          sLo += lo[e];
          sHi += hi[e];
        }
        const k = need[i];
        if (sLo > k || sHi < k) return false;
        for (const e of at[i]) {
          const nl = Math.max(lo[e], k - (sHi - hi[e]));
          const nh = Math.min(hi[e], k - (sLo - lo[e]));
          if (nl > nh) return false;
          if (nl !== lo[e] || nh !== hi[e]) {
            sLo += nl - lo[e];
            sHi += nh - hi[e];
            lo[e] = nl;
            hi[e] = nh;
            changed = true;
          }
        }
      }
      for (let e = 0; e < L; e++) {
        if (lo[e] === 0) continue;
        for (const c of cross[e]) {
          if (hi[c] === 0) continue;
          if (lo[c] > 0) return false;
          hi[c] = 0;
          changed = true;
        }
      }
      if (changed) continue;
      const linked = connect(lo, hi);
      if (linked === false) return false;
      if (linked !== "changed") return true;
    }
  }

  function search(lo: Int8Array, hi: Int8Array) {
    if (solutions >= limit || gaveUp) return;
    if (++steps > budget) {
      gaveUp = true;
      return;
    }
    if (!propagate(lo, hi)) return;
    // The open link with the fewest choices, preferring ones at busy islands.
    let pick = -1;
    let best = Infinity;
    for (let e = 0; e < L; e++) {
      const span = hi[e] - lo[e];
      if (span === 0) continue;
      const score = span * 100 - need[links[e].a] - need[links[e].b];
      if (score < best) {
        best = score;
        pick = e;
      }
    }
    if (pick < 0) {
      // Every link is settled; propagation already checked the counts and crossings.
      for (let i = 0; i < N; i++) parent[i] = i;
      let groups = N;
      for (let e = 0; e < L; e++) if (lo[e] > 0 && join(links[e].a, links[e].b)) groups--;
      if (groups === 1 || N === 0) {
        solutions++;
        found.push(Array.from(lo));
      }
      return;
    }
    guessed = true;
    for (let v = hi[pick]; v >= lo[pick]; v--) {
      const l = lo.slice();
      const h = hi.slice();
      l[pick] = h[pick] = v;
      search(l, h);
      if (solutions >= limit || gaveUp) return;
    }
  }

  const lo = new Int8Array(L);
  const hi = new Int8Array(L).fill(MAX_BRIDGES);
  search(lo, hi);
  return { solutions, complete: !gaveUp, found, guessed };
}

const DIRECTIONS: [number, number][] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

/**
 * A random layout: start with one island and keep sending a bridge out from
 * a random island in a random direction to a new island, never crossing or
 * touching what's there. Then a few extra bridges between islands that
 * already see each other close some loops. Returns island cells (sorted)
 * and the bridges between them.
 */
export function growLayout(n: number, target: number, rng: Rng) {
  const EMPTY = 0;
  const ISLAND = 1;
  const BRIDGE = 2;
  const grid = new Uint8Array(n * n);
  const start = Math.floor(rng() * n * n);
  const cells = [start];
  grid[start] = ISLAND;
  const built = new Map<string, number>();
  const key = (x: number, y: number) => (x < y ? `${x},${y}` : `${y},${x}`);
  const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < n && c < n;
  const touchesIsland = (r: number, c: number) =>
    DIRECTIONS.some(([dr, dc]) => inside(r + dr, c + dc) && grid[(r + dr) * n + c + dc] === ISLAND);
  const double = () => (rng() < 0.42 ? 2 : 1);

  for (let tries = 0; cells.length < target && tries < 600; tries++) {
    const from = cells[Math.floor(rng() * cells.length)];
    const [dr, dc] = DIRECTIONS[Math.floor(rng() * 4)];
    const length = 2 + Math.floor(rng() * Math.max(1, Math.ceil(n / 2) - 1));
    const r0 = rowOf(from, n);
    const c0 = colOf(from, n);
    const between: number[] = [];
    let ok = true;
    for (let k = 1; k < length && ok; k++) {
      const [r, c] = [r0 + dr * k, c0 + dc * k];
      if (!inside(r, c) || grid[r * n + c] !== EMPTY) ok = false;
      else between.push(r * n + c);
    }
    const [r, c] = [r0 + dr * length, c0 + dc * length];
    if (!ok || !inside(r, c) || grid[r * n + c] !== EMPTY || touchesIsland(r, c)) continue;
    const cell = r * n + c;
    for (const m of between) grid[m] = BRIDGE;
    grid[cell] = ISLAND;
    cells.push(cell);
    built.set(key(from, cell), double());
  }

  // Close a few loops between islands that see each other across open water.
  const sorted = [...cells].sort((x, y) => x - y);
  for (const link of linksOf(sorted.map((cell) => ({ cell })), n)) {
    const [x, y] = [sorted[link.a], sorted[link.b]];
    if (built.has(key(x, y)) || link.cells.some((m) => grid[m] !== EMPTY) || rng() > 0.35) continue;
    for (const m of link.cells) grid[m] = BRIDGE;
    built.set(key(x, y), double());
  }
  return { cells: sorted, bridges: (x: number, y: number) => built.get(key(x, y)) ?? 0 };
}

export type BridgesPuzzle = { size: number; islands: Island[]; solution: number[] };

/**
 * A board with exactly one answer that comes out by deduction alone, with no
 * trying. Layouts are cheap (about half of them qualify), so any with the
 * wrong number of islands, a second answer or a need to guess is skipped.
 */
export function generateBridges(difficulty: Difficulty, seed: number): BridgesPuzzle {
  const { size: n, islands: [fewest, most] } = BRIDGES_LEVELS[difficulty];
  const rng = createRng(seed);
  for (;;) {
    const target = fewest + Math.floor(rng() * (most - fewest + 1));
    const layout = growLayout(n, target, rng);
    if (layout.cells.length < fewest || layout.cells.length > most) continue;
    const links = linksOf(layout.cells.map((cell) => ({ cell })), n);
    const solution = links.map(({ a, b }) => layout.bridges(layout.cells[a], layout.cells[b]));
    const counts = bridgeCounts(layout.cells.length, links, solution);
    const islands = layout.cells.map((cell, i) => ({ cell, count: counts[i] }));
    const result = solveBridges(islands, n, 2, 20_000);
    if (!result.complete || result.solutions !== 1 || result.guessed) continue;
    return { size: n, islands, solution };
  }
}
