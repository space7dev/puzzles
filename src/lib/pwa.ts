/**
 * Installing and offline use. The service worker is only registered in
 * production builds: during development it would cache stale files.
 */

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let installPrompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Asks the browser not to clear saved puzzles, pictures and stats under storage pressure. */
const keepStorage = () => navigator.storage?.persist?.().catch(() => false);
const installed = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function setUpApp() {
  // Chrome and Edge offer installing through this event; keep it for the button.
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event as InstallPrompt;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    notify();
    void keepStorage();
  });
  // Only when installed: some browsers ask the user about persistence.
  if (installed()) void keepStorage();
  if (import.meta.env.PROD && "serviceWorker" in navigator)
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* Without it the app still works online. */
      });
    });
}

export const installAvailable = () => installPrompt !== null;

export function subscribeInstall(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function install() {
  const prompt = installPrompt;
  if (!prompt) return;
  await prompt.prompt();
  await prompt.userChoice.catch(() => undefined);
  // A prompt can only be used once.
  installPrompt = null;
  notify();
}
