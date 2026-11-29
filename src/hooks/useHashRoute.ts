import { useEffect, useState } from "react";
import { parseRoute } from "../games/registry";

/** The current page, from the URL hash (#/sudoku, #/slide, or home). */
export function useHashRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}
