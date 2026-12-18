/**
 * A puzzle's own 3D finish: what the solved board looks like, so the 3D can
 * start as an exact copy of it and lift off from there (see src/three/).
 */
export type SolveFinish =
  | {
      kind: "nonogram";
      size: number;
      solution: boolean[];
      /** The photo of a picture puzzle: the pixels take its colours. */
      pictureSrc?: string;
    }
  | {
      kind: "garden";
      size: number;
      /** The flower's cell in each row. */
      flowers: number[];
    }
  | {
      kind: "bridges";
      size: number;
      islands: { cell: number; count: number }[];
      /** The built bridges: islands a and b (indexes), and 1 or 2 bridges. */
      bridges: { a: number; b: number; count: number }[];
    }
  /* Grid puzzles: their squares are read from the board itself (src/three/grid.ts). */
  | { kind: "sudoku"; size: number }
  | { kind: "cages"; size: number; cages: { cells: number[]; target: number }[] }
  | {
      kind: "sums";
      size: number;
      /** Each sum: its clue square and its squares, in reading order. */
      runs: { clue: number; cells: number[] }[];
    }
  | { kind: "light"; size: number; lamps: number[] }
  | { kind: "mines"; size: number; mines: number[] }
  /* Picture and line puzzles. */
  | { kind: "slide"; size: number; src: string }
  | {
      kind: "jigsaw";
      size: number;
      src: string;
      /** Each piece's outline (SVG path), in its own units: its square is 0 to 1. */
      paths: string[];
    }
  | {
      kind: "pipes";
      size: number;
      /** Each square's open sides as it lies (UP, RIGHT, DOWN, LEFT bits). */
      open: number[];
      source: number;
    }
  | { kind: "dots"; size: number; paths: number[][] }
  | {
      kind: "words";
      size: number;
      /** The squares of each found word, in the order they were found. */
      words: number[][];
    };
