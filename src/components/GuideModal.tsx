import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, X } from "lucide-react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { Markdown } from "../lib/markdown";
import { hasGuide, loadGuide } from "../lib/guides";
import { games } from "../games/registry";
import { GameArt, hueStyle } from "./GameArt";
import "../styles/guide.css";

/**
 * A puzzle's full guide in a dialog. Links to other guides open them here,
 * with Back to return.
 */
export function GuideModal({ guide, onClose }: { guide: string; onClose: () => void }) {
  const ref = useDialogFocus(onClose);
  const [trail, setTrail] = useState([guide]);
  const current = trail[trail.length - 1];
  const [content, setContent] = useState<{ name: string; text: string } | { name: string; error: true }>();

  useEffect(() => {
    let live = true;
    loadGuide(current).then(
      (text) => live && setContent({ name: current, text }),
      () => live && setContent({ name: current, error: true }),
    );
    return () => {
      live = false;
    };
  }, [current]);
  // Each guide starts at the top.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [content, ref]);

  const open = (name: string) => {
    if (hasGuide(name) && name !== current) setTrail((t) => [...t, name]);
  };
  const ready = content?.name === current ? content : undefined;
  // A puzzle's guide wears that puzzle's colour and drawing.
  const game = games.find((g) => g.guide === current);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        ref={ref}
        className={`guide-modal${game ? " has-game" : ""}`}
        style={game ? hueStyle(game.id) : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        aria-busy={!ready}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="guide-bar">
          {trail.length > 1 ? (
            <button type="button" className="guide-back" onClick={() => setTrail((t) => t.slice(0, -1))}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span className="guide-badge">
              <BookOpen size={15} /> Player guide
            </span>
          )}
          {game && (
            <span className="guide-game" aria-hidden="true">
              <span className="guide-game-art game-card-art">
                <GameArt id={game.id} />
              </span>
              {game.category}
            </span>
          )}
          <button type="button" className="guide-close" aria-label="Close guide" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="guide-body">
          {!ready ? (
            <p className="guide-status" id="guide-title" role="status">
              Opening the guide…
            </p>
          ) : "error" in ready ? (
            <p className="guide-status" id="guide-title" role="alert">
              This guide couldn't be opened. Try again in a moment.
            </p>
          ) : (
            <Markdown source={ready.text} onGuideLink={open} titleId="guide-title" />
          )}
        </div>
      </section>
    </div>
  );
}
