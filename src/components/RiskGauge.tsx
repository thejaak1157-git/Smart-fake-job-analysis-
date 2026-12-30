interface RiskGaugeProps {
  score: number;
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  size?: number;
}

export function RiskGauge({ score, riskLevel, size = 188 }: RiskGaugeProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    riskLevel === 'Low Risk'
      ? '#22C55E'
      : riskLevel === 'Medium Risk'
        ? '#F59E0B'
        : '#EF4444';

  const glow =
    riskLevel === 'Low Risk'
      ? 'rgba(34, 197, 94, 0.28)'
      : riskLevel === 'Medium Risk'
        ? 'rgba(245, 158, 11, 0.28)'
        : 'rgba(239, 68, 68, 0.3)';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Risk score ${clamped} out of 100, classified as ${riskLevel}`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
            filter: `drop-shadow(0 0 10px ${glow})`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="font-mono font-tabular text-4xl font-semibold tracking-tight text-[#F8FAFC]">
          {clamped}
        </span>
        <span className="text-xs text-slate-400 mt-0.5 font-tabular">out of 100</span>
        <span className="text-xs font-semibold mt-2" style={{ color }}>
          {riskLevel}
        </span>
      </div>
    </div>
  );
}
