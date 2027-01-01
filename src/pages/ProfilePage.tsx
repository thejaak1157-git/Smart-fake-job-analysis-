import { useState } from 'react';
import { CheckCircle2, KeyRound, Shield } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useAuth } from '../components/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';

export function ProfilePage() {
  const { profile, refreshProfile, updateSession } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, headline, location, phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Unable to update profile.');
      } else {
        await refreshProfile();
        setMessage('Profile updated and saved to PostgreSQL.');
      }
    } catch {
      setError('Network error while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    setPwError(null);

    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await authFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwError(json.error || 'Unable to update password.');
      } else {
        if (json.token && json.user) {
          updateSession(json.token, json.user);
        }
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwMessage('Password updated successfully.');
      }
    } catch {
      setPwError('Network error while updating password.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <WorkspaceShell title="User Profile" breadcrumb="Workspace / Profile">
      <div className="max-w-2xl space-y-6">
        <div className="glass-surface rounded-2xl p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              {profile?.fullName}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">{profile?.email}</p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4]">
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>{profile?.isAdmin ? 'Administrator' : 'Registered User'}</span>
          </div>
        </div>

        <form onSubmit={handleSave} className="glass-surface rounded-2xl p-6 sm:p-8 space-y-5">
          {message && (
            <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#86EFAC] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{message}</span>
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="fullName" className="block text-xs font-medium text-slate-300 mb-1.5">
              Full Name *
            </label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="headline" className="block text-xs font-medium text-slate-300 mb-1.5">
              Career Role / Headline
            </label>
            <input
              id="headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g. Computer Science Graduate · Software Developer"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="location" className="block text-xs font-medium text-slate-300 mb-1.5">
                Location
              </label>
              <input
                id="location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Chennai, India"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                Phone Number (optional)
              </label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>

        <form onSubmit={handlePasswordChange} className="glass-surface rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-[#F8FAFC]">
            <KeyRound className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold">Change Password</h3>
          </div>

          {pwMessage && (
            <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#86EFAC] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{pwMessage}</span>
            </div>
          )}
          {pwError && (
            <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
              {pwError}
            </div>
          )}

          <div>
            <label htmlFor="currentPassword" className="block text-xs font-medium text-slate-300 mb-1.5">
              Current Password
            </label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="newPassword" className="block text-xs font-medium text-slate-300 mb-1.5">
                New Password
              </label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-medium text-slate-300 mb-1.5">
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={pwSaving}
              className="px-6 py-2.5 rounded-xl glass-interactive text-white text-sm font-semibold disabled:opacity-60"
            >
              {pwSaving ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </WorkspaceShell>
  );
}
