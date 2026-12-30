import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Search, Trash2 } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { RiskLabel } from '../components/RiskLabel.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { ApplicationHistoryDTO, JobWithResult } from '../lib/shared-types.ts';

const RISK_TABS = ['All', 'Low Risk', 'Medium Risk', 'High Risk'] as const;

export function HistoryPage() {
  const [view, setView] = useState<'analyses' | 'applications'>('analyses');
  const [jobs, setJobs] = useState<JobWithResult[]>([]);
  const [applications, setApplications] = useState<ApplicationHistoryDTO[]>([]);
  const [riskFilter, setRiskFilter] = useState<(typeof RISK_TABS)[number]>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = async (risk = riskFilter, q = search) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (risk !== 'All') params.set('risk', risk);
      if (q.trim()) params.set('q', q.trim());
      const res = await authFetch(`/api/jobs?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not fetch history');
      setJobs(json.jobs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job history.');
    } finally {
      setLoading(false);
    }
  };

  const loadApplications = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/applications');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not fetch applications');
      setApplications(json.applications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load application history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view === 'analyses') {
      loadJobs(riskFilter, search);
    } else {
      loadApplications();
    }
  }, [view, riskFilter]);

  const handleToggleSave = async (job: JobWithResult) => {
    const res = await authFetch(`/api/saved-jobs/${job.id}`, {
      method: job.isSaved ? 'DELETE' : 'POST',
    });
    if (res.ok) {
      setJobs((prev) => prev.map((item) => (item.id === job.id ? { ...item, isSaved: !item.isSaved } : item)));
    }
  };

  const handleDelete = async (jobId: number) => {
    const res = await authFetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
    if (res.ok) {
      setJobs((prev) => prev.filter((item) => item.id !== jobId));
    }
  };

  return (
    <WorkspaceShell title="Job & Application History" breadcrumb="Workspace / History">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Segmented View Toggle */}
          <div className="inline-flex items-center p-1 rounded-xl bg-white/5 border border-white/8 self-start">
            <button
              type="button"
              onClick={() => setView('analyses')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                view === 'analyses' ? 'bg-[#8B5CF6] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Job Analyses
            </button>
            <button
              type="button"
              onClick={() => setView('applications')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                view === 'applications'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Application History
            </button>
          </div>

          {view === 'analyses' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadJobs(riskFilter, search);
              }}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, role, email…"
                  className="glass-input w-full rounded-lg pl-9 pr-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
              >
                Search
              </button>
            </form>
          )}
        </div>

        {view === 'analyses' && (
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white/5 border border-white/8">
            {RISK_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRiskFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  riskFilter === tab
                    ? 'bg-white/12 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        {view === 'analyses' ? (
          <div className="glass-surface rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-400">Loading job history…</div>
            ) : jobs.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-slate-300">No job analyses match this filter yet.</p>
                <RouteLink
                  to="/submit"
                  className="inline-flex items-center px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-sm font-semibold"
                >
                  Analyze a Job
                </RouteLink>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                      <th className="py-3.5 px-5">Job & Company</th>
                      <th className="py-3.5 px-5">Recruiter Email</th>
                      <th className="py-3.5 px-5">Risk Score</th>
                      <th className="py-3.5 px-5">Date</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 text-sm">
                    {jobs.map((job) => (
                      <tr key={job.id} className="hover:bg-white/[0.025] transition-colors">
                        <td className="py-3.5 px-5">
                          <RouteLink
                            to={`/results/${job.id}`}
                            className="font-medium text-[#F8FAFC] hover:text-[#06B6D4] transition-colors"
                          >
                            {job.jobTitle}
                          </RouteLink>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {job.companyName} · {job.jobLocation}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-300">
                          {job.recruiterEmail}
                        </td>
                        <td className="py-3.5 px-5">
                          <RiskLabel level={job.riskLevel} score={job.riskScore} showScore />
                        </td>
                        <td className="py-3.5 px-5 text-xs text-slate-400 font-tabular whitespace-nowrap">
                          {new Date(job.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleSave(job)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                job.isSaved
                                  ? 'text-[#06B6D4] bg-[#06B6D4]/12'
                                  : 'text-slate-400 hover:text-white hover:bg-white/5'
                              }`}
                              aria-label={job.isSaved ? 'Remove saved job' : 'Save job'}
                            >
                              <Bookmark className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(job.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                              aria-label="Delete job analysis"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="glass-surface rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Loading application history…
              </div>
            ) : applications.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-300">
                No external application links have been opened yet. Links appear here after you
                confirm the safety warning modal on a job report.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                      <th className="py-3.5 px-5">Job</th>
                      <th className="py-3.5 px-5">Destination URL</th>
                      <th className="py-3.5 px-5">Risk at Click</th>
                      <th className="py-3.5 px-5">Warning Acknowledged</th>
                      <th className="py-3.5 px-5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 text-sm">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-white/[0.025]">
                        <td className="py-3.5 px-5">
                          <RouteLink
                            to={`/results/${app.jobId}`}
                            className="font-medium text-[#F8FAFC] hover:text-[#06B6D4]"
                          >
                            {app.jobTitle}
                          </RouteLink>
                          <div className="text-xs text-slate-400">{app.companyName}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <span className="font-mono text-xs text-[#06B6D4] inline-flex items-center gap-1 break-all max-w-xs">
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{app.applicationLink}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <RiskLabel level={app.riskLevelAtClick} />
                        </td>
                        <td className="py-3.5 px-5 text-xs text-slate-300">
                          {app.warningAcknowledged ? 'Yes' : 'Low-risk bypass'}
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs text-slate-400 font-tabular whitespace-nowrap">
                          {new Date(app.appliedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
