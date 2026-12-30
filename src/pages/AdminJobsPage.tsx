import { useEffect, useState } from 'react';
import { Check, Flag, Search, Trash2 } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { RiskLabel } from '../components/RiskLabel.tsx';
import { authFetch } from '../lib/firebase.ts';

interface AdminJobRow {
  id: number;
  companyName: string;
  jobTitle: string;
  jobLocation: string;
  salaryRange: string;
  recruiterEmail: string;
  isFlagged: boolean;
  moderationStatus: string;
  createdAt: string;
  riskScore: number;
  riskLevel: string;
  submitterEmail: string;
  submitterName: string;
}

export function AdminJobsPage() {
  const [jobs, setJobs] = useState<AdminJobRow[]>([]);
  const [riskFilter, setRiskFilter] = useState('All');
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
      const res = await authFetch(`/api/admin/jobs?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load submissions');
      setJobs(json.jobs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs(riskFilter, search);
  }, [riskFilter]);

  const moderateJob = async (id: number, moderationStatus: 'flagged' | 'reviewed') => {
    const res = await authFetch(`/api/admin/jobs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ moderationStatus, isFlagged: moderationStatus === 'flagged' }),
    });
    if (res.ok) {
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id ? { ...j, moderationStatus, isFlagged: moderationStatus === 'flagged' } : j,
        ),
      );
    }
  };

  const deleteJob = async (id: number) => {
    const res = await authFetch(`/api/admin/jobs/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setJobs((prev) => prev.filter((j) => j.id !== id));
    }
  };

  return (
    <WorkspaceShell title="Manage Submitted Jobs" breadcrumb="Administration / Jobs">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/8 self-start">
            {['All', 'Low Risk', 'Medium Risk', 'High Risk'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRiskFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  riskFilter === tab ? 'bg-[#8B5CF6] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadJobs(riskFilter, search);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search jobs or users…"
                className="glass-input rounded-lg pl-9 pr-3 py-2 text-xs w-56"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded-lg"
            >
              Filter
            </button>
          </form>
        </div>

        {error && (
          <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <div className="glass-surface rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">Loading submissions…</div>
          ) : jobs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No job advertisements match this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                    <th className="py-3.5 px-5">Job Posting</th>
                    <th className="py-3.5 px-5">Submitter</th>
                    <th className="py-3.5 px-5">Risk</th>
                    <th className="py-3.5 px-5">Moderation</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-white/[0.025]">
                      <td className="py-3.5 px-5">
                        <RouteLink
                          to={`/results/${job.id}`}
                          className="font-medium text-[#F8FAFC] hover:text-[#06B6D4]"
                        >
                          {job.jobTitle}
                        </RouteLink>
                        <div className="text-xs text-slate-400">
                          {job.companyName} · {job.recruiterEmail}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-400">
                        {job.submitterEmail}
                      </td>
                      <td className="py-3.5 px-5">
                        <RiskLabel level={job.riskLevel} score={job.riskScore} showScore />
                      </td>
                      <td className="py-3.5 px-5 text-xs capitalize text-slate-300">
                        {job.moderationStatus}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moderateJob(job.id, 'reviewed')}
                            className="p-1.5 text-slate-400 hover:text-[#22C55E] hover:bg-[#22C55E]/10 rounded-lg transition-colors"
                            title="Mark Reviewed"
                            aria-label="Mark job reviewed"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moderateJob(job.id, 'flagged')}
                            className="p-1.5 text-slate-400 hover:text-[#F59E0B] hover:bg-[#F59E0B]/10 rounded-lg transition-colors"
                            title="Flag as Suspicious"
                            aria-label="Flag job as suspicious"
                          >
                            <Flag className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteJob(job.id)}
                            className="p-1.5 text-slate-400 hover:text-[#EF4444] hover:bg-[#EF4444]/10 rounded-lg transition-colors"
                            title="Delete Submission"
                            aria-label="Delete job submission"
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
      </div>
    </WorkspaceShell>
  );
}
