import type { PuzzleImage, PuzzleStatus } from "./puzzle";
export type PuzzleBoardProps = {
  image: PuzzleImage;
  size: number;
  tiles: number[];
  status: PuzzleStatus;
  numbers: boolean;
  preview: boolean;
  onMove: (index: number) => void;
};
export type ImageLibraryProps = {
  images: PuzzleImage[];
  selected: string;
  onSelect: (id: string) => void;
  onUpload: (images: PuzzleImage[]) => void;
};
export type PuzzleSettingsProps = {
  size: number;
  setSize: (value: number) => void;
  numbers: boolean;
  setNumbers: (value: boolean) => void;
};

export type PuzzleStageProps = {
  image: PuzzleImage;
  size: number;
  numbers: boolean;
  preview: boolean;
  setPreview: (value: boolean) => void;
  puzzle: import("./puzzle").PuzzleState & {
    move: (index: number) => void;
    undo: () => void;
  };
  shuffle: () => void;
  onNext: () => void;
  /** Today's puzzle: no "next picture", and the same shuffle on restart. */
  daily?: boolean;
};

