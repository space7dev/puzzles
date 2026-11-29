import type { ReactNode } from "react";
import { ArrowRight, Puzzle, X } from "lucide-react";
import { useDialogFocus } from "../hooks/useDialogFocus";

export type HelpModalProps = { onClose: () => void; children: ReactNode };

/** Shell dialog; each game supplies its own instructions as children. */
export function HelpModal({ onClose, children }: HelpModalProps) {
  const ref = useDialogFocus(onClose);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        ref={ref}
        className="help-modal"
        role="dialog"
        aria-modal="true"
        aria-label="How to play"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="close-modal"
          aria-label="Close instructions"
          onClick={onClose}
        >
          <X />
        </button>
        <span className="brand-icon">
          <Puzzle />
        </span>
        {children}
        <button className="primary-button" onClick={onClose}>
          Got it. Let’s play <ArrowRight size={18} />
        </button>
      </section>
    </div>
  );
}
