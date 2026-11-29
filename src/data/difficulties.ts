import type { DropdownOption } from "../types/dropdown";
import type { Difficulty } from "../types/session";

export const difficultyOptions: readonly DropdownOption<Difficulty>[] = [
  { value: "easy", label: "Easy", description: "A few moves from home" },
  { value: "medium", label: "Medium", description: "A little more exploring" },
  { value: "hard", label: "Hard", description: "A thorough shuffle" },
];
