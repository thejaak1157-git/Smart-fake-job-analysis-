import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Trash2 } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { RiskLabel } from '../components/RiskLabel.tsx';
import { SafetyLinkModal } from '../components/SafetyLinkModal.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { JobWithResult } from '../lib/shared-types.ts';

interface SavedJobRow extends JobWithResult {
  savedId: number;
  savedAt: string;
  notes: string;
}

export function SavedJobsPage() {
  const [items, setItems] = useState<SavedJobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeModalJob, setActiveModalJob] = useState<SavedJobRow | null>(null);

  const fetchSaved = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/saved-jobs');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load saved jobs');
      setItems(json.savedJobs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load saved jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSaved();
  }, []);

  const handleRemove = async (jobId: number) => {
    const res = await authFetch(`/api/saved-jobs/${jobId}`, { method: 'DELETE' });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== jobId));
    }
  };

  const handleSaveNote = async (jobId: number, notes: string) => {
    await authFetch(`/api/saved-jobs/${jobId}`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  };

  return (
    <WorkspaceShell title="Saved Jobs" breadcrumb="Workspace / Saved Jobs">
      {error && (
        <div className="mb-5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-surface rounded-2xl p-10 text-center text-sm text-slate-400">
          Loading saved jobs…
        </div>
      ) : items.length === 0 ? (
        <div className="glass-surface rounded-2xl p-12 text-center space-y-3">
          <Bookmark className="w-8 h-8 text-slate-500 mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">No saved jobs yet</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Bookmark analyzed postings from their result report or history table to keep track of
            opportunities worth verifying further.
          </p>
          <div className="pt-2">
            <RouteLink
              to="/submit"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
            >
              Analyze a Job Posting
            </RouteLink>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {items.map((job) => (
            <div key={job.id} className="glass-surface rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <RouteLink
                      to={`/results/${job.id}`}
                      className="font-display text-lg font-semibold text-[#F8FAFC] hover:text-[#06B6D4] transition-colors"
                    >
                      {job.jobTitle}
                    </RouteLink>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {job.companyName} · {job.jobLocation} · {job.employmentType}
                    </div>
                  </div>
                  <RiskLabel level={job.riskLevel} score={job.riskScore} showScore />
                </div>

                <div className="text-xs text-slate-300 font-tabular">
                  {job.salaryRange} · Saved {new Date(job.savedAt).toLocaleDateString()}
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Personal note</label>
                  <input
                    type="text"
                    defaultValue={job.notes}
                    onBlur={(e) => handleSaveNote(job.id, e.target.value)}
                    placeholder="Add a reminder (e.g., verify HR on LinkedIn)…"
                    className="glass-input w-full rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <RouteLink
                    to={`/results/${job.id}`}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 border border-white/10 hover:bg-white/5 rounded-lg transition-colors"
                  >
                    View Report
                  </RouteLink>
                  {job.applicationLink && (
                    <button
                      type="button"
                      onClick={() => setActiveModalJob(job)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-lg transition-colors"
                    >
                      <span>Apply</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(job.id)}
                  className="p-1.5 text-slate-400 hover:text-[#EF4444] hover:bg-[#EF4444]/10 rounded-lg transition-colors"
                  aria-label="Remove from saved jobs"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeModalJob && (
        <SafetyLinkModal
          isOpen={true}
          onClose={() => setActiveModalJob(null)}
          jobId={activeModalJob.id}
          companyName={activeModalJob.companyName}
          jobTitle={activeModalJob.jobTitle}
          applicationLink={activeModalJob.applicationLink}
          riskLevel={activeModalJob.riskLevel}
          riskScore={activeModalJob.riskScore}
        />
      )}
    </WorkspaceShell>
  );
}
