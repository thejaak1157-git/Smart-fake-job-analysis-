import { useEffect, useState } from 'react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { authFetch } from '../lib/firebase.ts';
import { useAuth } from '../components/AuthContext.tsx';

interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  headline: string;
  location: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  jobCount: number;
}

export function AdminUsersPage() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/users');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load users');
      setUsers(json.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const updateUser = async (id: number, patch: { isActive?: boolean; role?: 'admin' | 'user' }) => {
    setError(null);
    const res = await authFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not update user.');
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, isActive: json.user.isActive, role: json.user.role } : u)),
    );
  };

  return (
    <WorkspaceShell title="Manage Users" breadcrumb="Administration / Users">
      {error && (
        <div className="mb-5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="glass-surface rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading registered users…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                  <th className="py-3.5 px-5">User</th>
                  <th className="py-3.5 px-5">Role</th>
                  <th className="py-3.5 px-5">Jobs Checked</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Joined</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {users.map((u) => {
                  const isSelf = u.id === profile?.id;
                  return (
                    <tr key={u.id} className="hover:bg-white/[0.025]">
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-[#F8FAFC]">{u.fullName}</div>
                        <div className="font-mono text-xs text-slate-400">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-200 capitalize">{u.role}</td>
                      <td className="py-3.5 px-5 font-mono font-tabular text-xs text-slate-200">
                        {u.jobCount}
                      </td>
                      <td className="py-3.5 px-5 text-xs">
                        <span className={u.isActive ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-400 font-tabular whitespace-nowrap">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {isSelf ? (
                          <span className="text-xs text-slate-500">Current account</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateUser(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })
                              }
                              className="px-2.5 py-1 text-xs font-medium text-slate-300 border border-white/10 hover:bg-white/5 rounded-lg transition-colors"
                            >
                              {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                              className="px-2.5 py-1 text-xs font-medium text-slate-300 border border-white/10 hover:bg-white/5 rounded-lg transition-colors"
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
