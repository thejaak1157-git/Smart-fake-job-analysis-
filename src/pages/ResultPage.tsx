import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Globe,
  Info,
  Mail,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { RiskGauge } from '../components/RiskGauge.tsx';
import { SafetyLinkModal } from '../components/SafetyLinkModal.tsx';
import { RouteLink, useRouter } from '../components/Router.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { JobWithResult } from '../lib/shared-types.ts';

export function ResultPage({ jobId }: { jobId: string }) {
  const { navigate } = useRouter();
  const [job, setJob] = useState<JobWithResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    authFetch(`/api/jobs/${jobId}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Report not found');
        return json;
      })
      .then((json) => {
        if (active) {
          setJob(json.job);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load analysis report.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [jobId]);

  const toggleSave = async () => {
    if (!job) return;
    setSaving(true);
    setFeedback(null);
    try {
      const method = job.isSaved ? 'DELETE' : 'POST';
      const res = await authFetch(`/api/saved-jobs/${job.id}`, { method });
      if (res.ok) {
        setJob({ ...job, isSaved: !job.isSaved });
        setFeedback(job.isSaved ? 'Removed from saved jobs.' : 'Saved to your bookmarked jobs.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!job) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/jobs/${job.id}`, { method: 'DELETE' });
      if (res.ok) {
        navigate('/history');
      } else {
        setError('Could not delete this job record.');
        setDeleting(false);
      }
    } catch {
      setError('Network error while deleting.');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <WorkspaceShell title="Analysis Report" breadcrumb="Workspace / Results">
        <div className="glass-surface rounded-2xl p-10 text-center text-sm text-slate-400">
          Loading detection report…
        </div>
      </WorkspaceShell>
    );
  }

  if (error || !job) {
    return (
      <WorkspaceShell title="Analysis Report" breadcrumb="Workspace / Results">
        <div className="glass-surface rounded-2xl p-10 text-center space-y-4">
          <p className="text-sm text-[#FCA5A5]">{error || 'Analysis report not found.'}</p>
          <RouteLink
            to="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-sm font-semibold"
          >
            Back to Dashboard
          </RouteLink>
        </div>
      </WorkspaceShell>
    );
  }

  const v = job.validationSummary;

  return (
    <WorkspaceShell title={job.jobTitle} breadcrumb={`Workspace / Results / #${job.id}`}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <RouteLink
            to="/history"
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to History</span>
          </RouteLink>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSave}
              disabled={saving}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                job.isSaved
                  ? 'border-[#06B6D4]/40 bg-[#06B6D4]/15 text-[#67E8F9]'
                  : 'border-white/10 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              <span>{job.isSaved ? 'Saved' : 'Save Job'}</span>
            </button>

            {job.applicationLink && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white transition-colors whitespace-nowrap"
              >
                <span>Open Application Link</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
              aria-label="Delete job analysis"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {feedback && (
          <div className="rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/10 px-4 py-2.5 text-xs text-[#67E8F9]">
            {feedback}
          </div>
        )}

        {/* Primary Summary Hero */}
        <div className="glass-surface-strong rounded-2xl p-6 sm:p-8 grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex justify-center">
            <RiskGauge score={job.riskScore} riskLevel={job.riskLevel} size={196} />
          </div>

          <div className="md:col-span-8 space-y-4">
            <div>
              <div className="text-xs text-slate-400 font-tabular">
                {job.companyName} · {job.jobLocation} · {job.employmentType} · Analyzed{' '}
                {new Date(job.analyzedAt).toLocaleString()}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC] mt-1.5">
                {job.classificationMessage}
              </h2>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300 pt-1">
              <span className="font-tabular">Salary: {job.salaryRange}</span>
              <span>Experience: {job.experienceRequired}</span>
              <span className="font-tabular">Warning Rules Triggered: {job.warningSigns.length}</span>
              <span className="font-tabular">
                Positive Checks: {job.positiveIndicators.length}
              </span>
            </div>

            <div className="rounded-xl bg-[#0B1020]/60 border border-white/8 p-3.5 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
              <Info className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{job.disclaimer}</span>
            </div>
          </div>
        </div>

        {/* Warning Signs & Positive Indicators */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-5">
            <section className="glass-surface rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                  Detected Warning Signs
                </h3>
                <span className="font-mono font-tabular text-xs text-slate-400">
                  {job.warningSigns.length} triggered
                </span>
              </div>

              {job.warningSigns.length === 0 ? (
                <div className="p-6 text-sm text-slate-300 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" aria-hidden="true" />
                  <span>No predefined warning rules were triggered by this listing.</span>
                </div>
              ) : (
                <div className="divide-y divide-white/6">
                  {job.warningSigns.map((sign) => (
                    <div key={sign.ruleKey} className="p-5 space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-2">
                          {sign.severity === 'high' ? (
                            <ShieldAlert className="w-4 h-4 text-[#EF4444] shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                          )}
                          <span className="text-sm font-semibold text-[#F8FAFC]">{sign.title}</span>
                        </div>
                        <span
                          className={`font-mono font-tabular text-xs font-semibold shrink-0 ${
                            sign.severity === 'high'
                              ? 'text-[#EF4444]'
                              : sign.severity === 'medium'
                                ? 'text-[#F59E0B]'
                                : 'text-slate-300'
                          }`}
                        >
                          +{sign.points} pts
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        Category: {sign.category}
                      </div>
                      <div className="text-xs text-[#F8FAFC]/90 bg-white/[0.03] border border-white/8 rounded-lg px-3 py-2">
                        {sign.evidence}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{sign.explanation}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="glass-surface rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                Submitted Job Description
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {job.jobDescription}
              </p>
            </section>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Positive Indicators */}
            <section className="glass-surface rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                Positive Verification Indicators
              </h3>
              {job.positiveIndicators.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No positive verification markers were satisfied by this listing.
                </p>
              ) : (
                <div className="space-y-3">
                  {job.positiveIndicators.map((pos, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-xs font-semibold text-[#F8FAFC]">{pos.title}</div>
                        <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                          {pos.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recruiter & Company Summary */}
            <section className="glass-surface rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                Company & Recruiter Details
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-slate-400">Recruiter Email</div>
                    <div className="font-mono text-[#F8FAFC] break-all mt-0.5">
                      {job.recruiterEmail}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-slate-400">Company Website</div>
                    <div className="font-mono text-[#F8FAFC] break-all mt-0.5">
                      {job.companyWebsite || 'Not provided'}
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-white/8 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Email format:</span>{' '}
                    <span className={v?.emailValid ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                      {v?.emailValid ? 'Valid' : 'Invalid'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Duplicate check:</span>{' '}
                    <span className={v?.isDuplicate ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                      {v?.isDuplicate ? 'Match found' : 'Unique'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Salary parsed:</span>{' '}
                    <span className={v?.salaryParsed ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                      {v?.salaryParsed ? 'Yes' : 'Text only'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Word count:</span>{' '}
                    <span className="font-mono font-tabular text-slate-200">
                      {v?.descriptionWordCount ?? 0}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Safety Precautions */}
            <section className="glass-surface rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                Suggested Safety Precautions
              </h3>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                {job.safetyPrecautions.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>

      <SafetyLinkModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        jobId={job.id}
        companyName={job.companyName}
        jobTitle={job.jobTitle}
        applicationLink={job.applicationLink}
        riskLevel={job.riskLevel}
        riskScore={job.riskScore}
        onRecorded={() => setFeedback('Application link visit recorded in your history.')}
      />
    </WorkspaceShell>
  );
}
