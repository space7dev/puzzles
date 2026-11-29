import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { getInitialTheme, saveTheme } from "../lib/theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState(getInitialTheme);
  const dark = theme === "dark";
  const label = `Switch to ${dark ? "light" : "dark"} theme`;

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
  }

  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
