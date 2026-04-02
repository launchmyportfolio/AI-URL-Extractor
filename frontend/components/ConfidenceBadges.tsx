/**
 * Confidence summary badges for per-field extraction confidence.
 */
import { ConfidenceScores } from "../hooks/useExtractor";

interface ConfidenceBadgesProps {
  scores: ConfidenceScores;
}

function scoreTone(score: number): string {
  if (score >= 0.9) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (score >= 0.7) {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-rose-100 text-rose-700";
}

export function ConfidenceBadges({ scores }: ConfidenceBadgesProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Object.entries(scores).map(([field, score]) => (
        <div key={field} className="glass-panel rounded-2xl p-4 shadow-panel">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">{field}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${scoreTone(score)}`}>
              {Math.round(score * 100)}%
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
