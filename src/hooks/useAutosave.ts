import { useEffect, useState } from "react";

/**
 * Persists `value` whenever it changes. Does nothing when storage was found
 * unavailable on load, so a failed load can never overwrite real saved data.
 * Returns true once saving is known not to work.
 */
export function useAutosave<T>(
  value: T,
  save: (value: T) => Promise<void>,
  available: boolean,
) {
  const [failed, setFailed] = useState(!available);
  useEffect(() => {
    if (!available) return;
    let current = true;
    save(value).then(
      () => current && setFailed(false),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [value, save, available]);
  return failed;
}
