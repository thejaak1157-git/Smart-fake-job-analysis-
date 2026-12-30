import { useEffect, useState } from 'react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { RiskLabel } from '../components/RiskLabel.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { ActivityLogDTO } from '../lib/shared-types.ts';

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalJobs: number;
    lowRisk: number;
    mediumRisk: number;
    highRisk: number;
    totalRules: number;
    activeRules: number;
  };
  flaggedJobs: Array<{
    id: number;
    companyName: string;
    jobTitle: string;
    recruiterEmail: string;
    isFlagged: boolean;
    moderationStatus: string;
    createdAt: string;
    riskScore: number;
    riskLevel: string;
    submitterEmail: string;
  }>;
  recentLogs: ActivityLogDTO[];
}

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    authFetch('/api/admin/overview')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load admin dashboard');
        return json;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = data?.stats;

  return (
    <WorkspaceShell title="Admin Dashboard" breadcrumb="Administration / Overview">
      {error && (
        <div className="mb-6 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-slate-400">Registered Users</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.totalUsers ?? 0}
          </div>
          <RouteLink to="/admin/users" className="text-xs text-[#06B6D4] hover:text-white mt-2 inline-block">
            Manage users →
          </RouteLink>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-slate-400">Submitted Jobs</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.totalJobs ?? 0}
          </div>
          <RouteLink to="/admin/jobs" className="text-xs text-[#06B6D4] hover:text-white mt-2 inline-block">
            Review submissions →
          </RouteLink>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-[#EF4444]">High-Risk Flagged</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.highRisk ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-tabular">
            Medium: {stats?.mediumRisk ?? 0} · Low: {stats?.lowRisk ?? 0}
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-[#8B5CF6]">Active Rules</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : `${stats?.activeRules ?? 0}/${stats?.totalRules ?? 0}`}
          </div>
          <RouteLink to="/admin/rules" className="text-xs text-[#06B6D4] hover:text-white mt-2 inline-block">
            Configure rules →
          </RouteLink>
        </div>
      </div>

      <div className="mt-6 grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              High-Risk Submissions Queue
            </h2>
            <RouteLink to="/admin/jobs" className="text-xs text-[#06B6D4] hover:text-white">
              View all jobs
            </RouteLink>
          </div>
          {!loading && (!data?.flaggedJobs || data.flaggedJobs.length === 0) ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No high-risk job submissions have been flagged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                    <th className="py-3 px-5">Posting</th>
                    <th className="py-3 px-5">Submitted By</th>
                    <th className="py-3 px-5 text-right">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {(data?.flaggedJobs || []).map((job) => (
                    <tr key={job.id} className="hover:bg-white/[0.025]">
                      <td className="py-3.5 px-5">
                        <RouteLink
                          to={`/results/${job.id}`}
                          className="font-medium text-[#F8FAFC] hover:text-[#06B6D4]"
                        >
                          {job.jobTitle}
                        </RouteLink>
                        <div className="text-xs text-slate-400">{job.companyName}</div>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-400">
                        {job.submitterEmail}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <RiskLabel level={job.riskLevel} score={job.riskScore} showScore />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/8">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Recent Platform Activity
            </h2>
          </div>
          <div className="divide-y divide-white/6 max-h-[420px] overflow-y-auto">
            {(!data?.recentLogs || data.recentLogs.length === 0) && !loading && (
              <div className="p-6 text-xs text-slate-400 text-center">No activity logged yet.</div>
            )}
            {(data?.recentLogs || []).map((log) => (
              <div key={log.id} className="px-6 py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F8FAFC]">{log.action}</span>
                  <span className="text-[11px] text-slate-500 font-tabular shrink-0">
                    {new Date(log.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {log.details && <div className="text-xs text-slate-400 leading-snug">{log.details}</div>}
                {log.actorEmail && (
                  <div className="font-mono text-[11px] text-slate-500">{log.actorEmail}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
