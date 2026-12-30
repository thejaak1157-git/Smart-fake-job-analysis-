import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';

export function RiskLabel({
  level,
  score,
  showScore = false,
}: {
  level: string;
  score?: number;
  showScore?: boolean;
}) {
  if (level === 'Low Risk') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22C55E] whitespace-nowrap shrink-0">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Low Risk</span>
        {showScore && typeof score === 'number' && (
          <span className="font-mono font-tabular text-slate-300 font-normal">({score})</span>
        )}
      </span>
    );
  }
  if (level === 'Medium Risk') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F59E0B] whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Medium Risk</span>
        {showScore && typeof score === 'number' && (
          <span className="font-mono font-tabular text-slate-300 font-normal">({score})</span>
        )}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EF4444] whitespace-nowrap shrink-0">
      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
      <span>High Risk</span>
      {showScore && typeof score === 'number' && (
        <span className="font-mono font-tabular text-slate-300 font-normal">({score})</span>
      )}
    </span>
  );
}
