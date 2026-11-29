export type PuzzleImage = {
  id: string;
  name: string;
  location: string;
  src: string;
  custom?: boolean;
  originalSrc?: string;
};
export type PuzzleStatus = "ready" | "playing" | "solved";
export type PuzzleState = {
  tiles: number[];
  moves: number;
  elapsed: number;
  status: PuzzleStatus;
  history: number[][];
  /** The shuffle's seed; missing in saves from before stats existed. */
  seed?: number;
};
declare global {
  interface Window {
    render_game_to_text: () => string;
    advanceTime: (ms: number) => Promise<void>;
  }
}
