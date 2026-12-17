import { useEffect, useRef } from "react";
import { isDarkTheme } from "../lib/theme";

/**
 * The 3D part of the "blossom" finish, over the solved board. If WebGL
 * isn't there it draws nothing, and the effect's glowing pollen still plays.
 */
export function BlossomBurst() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // With reduced motion the whole effect is hidden (celebration.css).
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    import("../three/blossomScene")
      .then(({ createBlossomBurst }) => {
        const element = container.current;
        if (cancelled || !element) return;
        // The board's puzzle colour (--hue is set on the page).
        const hue = getComputedStyle(element).getPropertyValue("--hue").trim() || undefined;
        dispose = createBlossomBurst(element, { dark: isDarkTheme(), hue }).dispose;
      })
      .catch((error) => {
        // No WebGL: the pollen is enough.
        if (import.meta.env.DEV) console.warn("Blossom burst unavailable:", error);
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return <div ref={container} className="blossom-burst" />;
}
