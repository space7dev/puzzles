import { ArrowRight, RotateCcw } from "lucide-react";
import type { CompletionActionsProps } from "../../types/improvements";
export function CompletionActions({
  onNext,
  onReplay,
}: CompletionActionsProps) {
  return (
    <div className="completion-actions">
      <button onClick={onReplay}>
        <RotateCcw size={16} /> Play again
      </button>
      <button className="primary-button" onClick={onNext}>
        Next picture <ArrowRight size={16} />
      </button>
    </div>
  );
}
