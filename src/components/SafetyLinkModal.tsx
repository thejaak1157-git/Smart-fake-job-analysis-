import { useState } from 'react';
import { AlertTriangle, ExternalLink, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface SafetyLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: number;
  companyName: string;
  jobTitle: string;
  applicationLink: string;
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  riskScore: number;
  onRecorded?: () => void;
}

export function SafetyLinkModal({
  isOpen,
  onClose,
  jobId,
  companyName,
  jobTitle,
  applicationLink,
  riskLevel,
  riskScore,
  onRecorded,
}: SafetyLinkModalProps) {
  const [acknowledged, setAcknowledged] = useState(riskLevel === 'Low Risk');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isElevatedRisk = riskLevel !== 'Low Risk';

  const handleProceed = async () => {
    if (isElevatedRisk && !acknowledged) {
      setError('Please confirm that you understand the safety risks before continuing.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await authFetch(`/api/applications/${jobId}`, {
        method: 'POST',
        body: JSON.stringify({ warningAcknowledged: acknowledged }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not record this application action.');
        setSubmitting(false);
        return;
      }
      onRecorded?.();
      setSubmitting(false);
      // Safe explicit user-initiated navigation in a new tab using noopener
      const anchor = document.createElement('a');
      anchor.href = data.verifiedUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      onClose();
    } catch {
      setError('Network error while recording your action. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1020]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-modal-title"
    >
      <div className="glass-surface-strong w-full max-w-lg rounded-2xl p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {riskLevel === 'High Risk' ? (
              <ShieldAlert className="w-6 h-6 text-[#EF4444] shrink-0" />
            ) : riskLevel === 'Medium Risk' ? (
              <AlertTriangle className="w-6 h-6 text-[#F59E0B] shrink-0" />
            ) : (
              <ShieldCheck className="w-6 h-6 text-[#22C55E] shrink-0" />
            )}
            <div>
              <h2 id="safety-modal-title" className="text-lg font-semibold text-[#F8FAFC]">
                External Application Warning
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 font-tabular">
                {companyName} · {jobTitle} · Score {riskScore}/100
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Close warning dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-300 leading-relaxed">
          <p>
            {riskLevel === 'High Risk'
              ? 'This advertisement triggered multiple high-risk rule indicators. We strongly recommend avoiding external forms, fee requests, or sharing personal IDs.'
              : riskLevel === 'Medium Risk'
                ? 'Some details in this posting require further verification. Confirm the recruiter domain and employer identity before submitting personal information.'
                : 'No major red flags were detected by our predefined rules, though you should still independently verify the destination URL before submitting sensitive data.'}
          </p>

          <div className="rounded-xl bg-[#0B1020]/70 border border-white/10 p-3.5">
            <div className="text-xs text-slate-400 mb-1">Destination URL</div>
            <div className="font-mono text-xs text-[#06B6D4] break-all">{applicationLink}</div>
          </div>

          {isElevatedRisk && (
            <label className="flex items-start gap-3 cursor-pointer select-none text-xs text-slate-200 leading-relaxed">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5 accent-[#8B5CF6] w-4 h-4 shrink-0"
              />
              <span>
                I understand this link is external and unverified, and I will not pay fees or share
                bank details, OTPs, or government IDs upfront.
              </span>
            </label>
          )}

          {error && <p className="text-xs text-[#EF4444]">{error}</p>}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white rounded-lg border border-white/10 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleProceed}
            disabled={submitting || (isElevatedRisk && !acknowledged)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
              riskLevel === 'High Risk'
                ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                : 'bg-[#8B5CF6] hover:bg-[#7C3AED] text-white'
            }`}
          >
            <span>{submitting ? 'Logging…' : 'Open External Link'}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
