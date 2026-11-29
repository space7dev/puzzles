import { useEffect, useState } from "react";

export type LoadedSave<T> = { value: T; available: boolean };

/**
 * Loads a game's saved data once. If storage can't be read, falls back to
 * `fallback` and reports storage as unavailable so nothing is overwritten.
 */
export function useLoadedSave<T>(
  load: () => Promise<T>,
  fallback: () => T,
): LoadedSave<T> | undefined {
  const [result, setResult] = useState<LoadedSave<T>>();
  useEffect(() => {
    let mounted = true;
    load()
      .then((value) => mounted && setResult({ value, available: true }))
      .catch(() => mounted && setResult({ value: fallback(), available: false }));
    return () => {
      mounted = false;
    };
    // Load once per mount; callers pass module-level functions.
  }, []);
  return result;
}
