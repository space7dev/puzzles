/**
 * Garden effects: the 3D backdrop (fireflies and petals) and the blossom
 * finish. On unless the player turns them off; the choice stays on this device.
 */

const storageKey = "piece-by-piece-garden-effects";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(storageKey) !== "off";
  } catch {
    return true;
  }
}

let on = read();

export const gardenEffectsOn = () => on;

export function setGardenEffects(next: boolean) {
  on = next;
  try {
    localStorage.setItem(storageKey, next ? "on" : "off");
  } catch {
    // Still applies for this visit when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeGardenEffects(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
