import type { DropdownOption } from "../../types/dropdown";
import type { Difficulty } from "../../types/session";

export const sudokuDifficulties: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: "Plenty of clues to start" },
  { value: "medium", label: "Medium", description: "Fewer clues, no tricks" },
  { value: "hard", label: "Hard", description: "Needs pairs and pointing" },
];
