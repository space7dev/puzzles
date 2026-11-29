import { useSyncExternalStore } from "react";
import { Download } from "lucide-react";
import { install, installAvailable, subscribeInstall } from "../lib/pwa";

/** Shown only when the browser offers to install the app. */
export function InstallButton() {
  const available = useSyncExternalStore(subscribeInstall, installAvailable);
  if (!available) return null;
  return (
    <button
      type="button"
      className="install-button"
      onClick={() => void install()}
      aria-label="Install app"
      title="Install Piece by Piece to play from your home screen or desktop, even offline"
    >
      <Download size={15} />
      <span className="install-label">Install</span>
    </button>
  );
}
