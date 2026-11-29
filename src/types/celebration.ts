import type { CSSProperties } from "react";

export type FireworkBurst = {
  x: number;
  y: number;
  delay: number;
  color: string;
};

export type FireworkStyle = CSSProperties & {
  "--spark-x"?: string;
  "--spark-y"?: string;
  "--spark-fall"?: string;
  "--burst-color"?: string;
};
