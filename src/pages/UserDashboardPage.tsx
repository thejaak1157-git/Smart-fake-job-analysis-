import { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, ExternalLink, FileSearch } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { RiskLabel } from '../components/RiskLabel.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { ActivityLogDTO } from '../lib/shared-types.ts';

interface DashboardData {
  stats: {
    totalAnalyzed: number;
    lowRisk: number;
    mediumRisk: number;
    highRisk: number;
    savedJobs: number;
    applications: number;
  };
  recentJobs: Array<{
    id: number;
    companyName: string;
    jobTitle: string;
    jobLocation: string;
    salaryRange: string;
    createdAt: string;
    riskScore: number;
    riskLevel: string;
  }>;
  recentActivity: ActivityLogDTO[];
}

export function UserDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    authFetch('/api/dashboard')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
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
          setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = data?.stats;
  const total = stats?.totalAnalyzed || 0;
  const lowPct = total ? Math.round(((stats?.lowRisk || 0) / total) * 100) : 0;
  const medPct = total ? Math.round(((stats?.mediumRisk || 0) / total) * 100) : 0;
  const highPct = total ? Math.round(((stats?.highRisk || 0) / total) * 100) : 0;

  return (
    <WorkspaceShell title="User Dashboard" breadcrumb="Workspace / Overview">
      {error && (
        <div className="mb-6 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Stat Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-slate-400">Total Analyzed</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.totalAnalyzed ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">Stored evaluations</div>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-[#22C55E]">Low Risk</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.lowRisk ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-tabular">{lowPct}% of total</div>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-[#F59E0B]">Medium Risk</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.mediumRisk ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-tabular">{medPct}% of total</div>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="text-xs text-[#EF4444]">High Risk</div>
          <div className="font-mono font-tabular text-3xl font-semibold text-[#F8FAFC] mt-2">
            {loading ? '—' : stats?.highRisk ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-tabular">{highPct}% of total</div>
        </div>
      </div>

      {/* Distribution & Quick Actions */}
      <div className="mt-6 grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-surface rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                Risk Distribution
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Calculated dynamically from your analyzed job advertisements
              </p>
            </div>
            <RouteLink
              to="/history"
              className="text-xs font-medium text-[#06B6D4] hover:text-white transition-colors whitespace-nowrap"
            >
              View full history →
            </RouteLink>
          </div>

          <div className="h-3.5 rounded-full bg-white/8 overflow-hidden flex">
            {total > 0 ? (
              <>
                <div
                  className="bg-[#22C55E] transition-all duration-500"
                  style={{ width: `${lowPct}%` }}
                  title={`Low Risk: ${stats?.lowRisk || 0}`}
                />
                <div
                  className="bg-[#F59E0B] transition-all duration-500"
                  style={{ width: `${medPct}%` }}
                  title={`Medium Risk: ${stats?.mediumRisk || 0}`}
                />
                <div
                  className="bg-[#EF4444] transition-all duration-500"
                  style={{ width: `${highPct}%` }}
                  title={`High Risk: ${stats?.highRisk || 0}`}
                />
              </>
            ) : (
              <div className="w-full bg-white/5" />
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-slate-300 font-tabular">
            <span>Low Risk (0–20): {stats?.lowRisk ?? 0}</span>
            <span>Medium Risk (21–50): {stats?.mediumRisk ?? 0}</span>
            <span>High Risk (51–100): {stats?.highRisk ?? 0}</span>
          </div>
        </div>

        <div className="lg:col-span-4 glass-surface rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">Quick Actions</h2>
            <div className="flex items-center justify-between text-sm text-slate-300 pt-1">
              <span className="inline-flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
                Saved Jobs
              </span>
              <span className="font-mono font-tabular text-white">{stats?.savedJobs ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span className="inline-flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-[#8B5CF6]" aria-hidden="true" />
                Applications Logged
              </span>
              <span className="font-mono font-tabular text-white">{stats?.applications ?? 0}</span>
            </div>
          </div>

          <RouteLink
            to="/submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
          >
            <FileSearch className="w-4 h-4" aria-hidden="true" />
            <span>Analyze New Job</span>
          </RouteLink>
        </div>
      </div>

      {/* Recent Analyses + Recent Activity */}
      <div className="mt-6 grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Recent Job Analyses
            </h2>
            <RouteLink to="/history" className="text-xs text-[#06B6D4] hover:text-white">
              All records
            </RouteLink>
          </div>

          {!loading && (!data?.recentJobs || data.recentJobs.length === 0) ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-300">
                You have not analyzed any job advertisements yet.
              </p>
              <RouteLink
                to="/submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold"
              >
                <span>Submit Your First Job</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </RouteLink>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                    <th className="py-3 px-5">Role & Company</th>
                    <th className="py-3 px-5">Risk</th>
                    <th className="py-3 px-5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {(data?.recentJobs || []).map((job) => (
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
                      <td className="py-3.5 px-5">
                        <RiskLabel level={job.riskLevel} score={job.riskScore} showScore />
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs text-slate-400 font-tabular whitespace-nowrap">
                        {new Date(job.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/8">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">Recent Activity</h2>
          </div>
          <div className="divide-y divide-white/6">
            {(!data?.recentActivity || data.recentActivity.length === 0) && !loading && (
              <div className="p-6 text-xs text-slate-400 text-center">
                Your actions will appear here once you analyze or save a job.
              </div>
            )}
            {(data?.recentActivity || []).map((log) => (
              <div key={log.id} className="px-6 py-3.5 space-y-1">
                <div className="text-xs font-semibold text-[#F8FAFC]">{log.action}</div>
                {log.details && <div className="text-xs text-slate-400 leading-snug">{log.details}</div>}
                <div className="text-[11px] text-slate-500 font-tabular">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
