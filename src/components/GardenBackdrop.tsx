import { useEffect, useRef, useState } from "react";
import type { GardenLook, GardenScene } from "../three/gardenScene";
import { isDarkTheme } from "../lib/theme";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * The living backdrop behind every page: fireflies and drifting petals in
 * 3D (three.js, loaded after the page is up). With reduced motion it's a
 * still picture; without WebGL the page simply keeps its painted glow.
 */
export function GardenBackdrop({ hue, calm }: { hue?: string; calm: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const scene = useRef<GardenScene | null>(null);
  const look = useRef<GardenLook>({ dark: true, hue, calm });
  look.current = { ...look.current, hue, calm };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let created: GardenScene | undefined;
    const motion = window.matchMedia(REDUCED_MOTION);
    const onMotion = () => created?.setMotion(!motion.matches);
    // Follow the theme toggle (it sets data-theme on <html>).
    const themeWatch = new MutationObserver(() => {
      look.current = { ...look.current, dark: isDarkTheme() };
      created?.setLook(look.current);
    });

    import("../three/gardenScene")
      .then(({ createGardenScene }) => {
        if (cancelled || !container.current) return;
        look.current = { ...look.current, dark: isDarkTheme() };
        created = createGardenScene(container.current, look.current, !motion.matches);
        scene.current = created;
        motion.addEventListener("change", onMotion);
        themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        setReady(true);
      })
      .catch((error) => {
        // No WebGL (or offline before the 3D was saved): the painted backdrop is enough.
        if (import.meta.env.DEV) console.warn("Garden backdrop unavailable:", error);
      });

    return () => {
      cancelled = true;
      motion.removeEventListener("change", onMotion);
      themeWatch.disconnect();
      created?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.setLook(look.current);
  }, [hue, calm]);

  return <div ref={container} className={`garden-backdrop${ready ? " ready" : ""}`} aria-hidden="true" />;
}
