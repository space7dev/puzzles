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
    };
