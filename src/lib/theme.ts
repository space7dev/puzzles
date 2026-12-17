import type { Theme } from "../types/theme";

const storageKey = "piece-by-piece-theme";

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Theme switching still works when browser storage is unavailable.
  }
  // Midnight (dark) is the design's home; Daylight is a click away.
  return "dark";
}

/** The theme showing now (as set on <html>). */
export const isDarkTheme = () => document.documentElement.dataset.theme === "dark";

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#0b0f1a" : "#eef0f9");
}

export function saveTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Keep the selected theme for this session even if persistence is blocked.
  }
}
