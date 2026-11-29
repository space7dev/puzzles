import type { Difficulty } from "./session";
import type { PuzzleImage } from "./puzzle";
import type { DropdownOption } from "./dropdown";
export type PlayPreferencesProps = {
  difficulty: Difficulty;
  onDifficulty: (value: Difficulty) => void;
  sound: boolean;
  onSound: (value: boolean) => void;
  label?: string;
  note?: string;
  options?: readonly DropdownOption<Difficulty>[];
  /** Hide the difficulty choice (the daily puzzle's is fixed). */
  fixed?: boolean;
};
export type CompletionActionsProps = {
  onNext: () => void;
  onReplay: () => void;
};
export type ImageCropperProps = {
  image: PuzzleImage;
  onSave: (src: string) => void;
  onClose: () => void;
};
export type CropSettings = { x: number; y: number; zoom: number };
export type SwipeStart = {
  x: number;
  y: number;
  index: number;
  pointerId: number;
};
