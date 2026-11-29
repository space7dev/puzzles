export type DropdownOption<T extends string> = {
  value: T;
  label: string;
  description?: string;
};

export type DropdownProps<T extends string> = {
  label: string;
  value: T;
  options: readonly DropdownOption<T>[];
  onChange: (value: T) => void;
};
