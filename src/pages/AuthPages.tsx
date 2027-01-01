import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { PublicShell } from '../components/PublicShell.tsx';
import { RouteLink, useRouter } from '../components/Router.tsx';
import { useAuth } from '../components/AuthContext.tsx';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register, error, clearError, profile } = useAuth();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isRegister = mode === 'register';
  const displayedError = localError || error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (isRegister) {
      if (fullName.trim().length < 2) {
        setLocalError('Full name must be at least 2 characters long.');
        return;
      }
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const user = await register(fullName.trim(), normalizedEmail, password, confirmPassword);
      setSubmitting(false);
      if (user) {
        navigate('/dashboard');
      }
      return;
    }

    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }
    setSubmitting(true);
    const user = await login(normalizedEmail, password);
    setSubmitting(false);
    if (user) {
      navigate(user.isAdmin ? '/admin' : '/dashboard');
    }
  };

  if (profile) {
    return (
      <PublicShell>
        <div className="max-w-md mx-auto px-5 py-24">
          <div className="glass-surface rounded-2xl p-8 text-center space-y-5">
            <ShieldCheck className="w-10 h-10 text-[#22C55E] mx-auto" />
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">You are signed in</h1>
            <p className="text-sm text-slate-300">
              Active account: <span className="font-medium text-white">{profile.email}</span>
            </p>
            <div className="flex flex-col gap-3 pt-2">
              <RouteLink
                to="/dashboard"
                className="w-full py-2.5 px-4 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Go to User Dashboard
              </RouteLink>
              {profile.isAdmin && (
                <RouteLink
                  to="/admin"
                  className="w-full py-2.5 px-4 glass-interactive text-white text-sm font-medium rounded-xl"
                >
                  Open Admin Dashboard
                </RouteLink>
              )}
            </div>
          </div>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <div className="max-w-lg mx-auto px-5 py-14 sm:py-20">
        <div className="glass-surface-strong rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center mx-auto mb-3">
              {isRegister ? (
                <UserPlus className="w-5 h-5 text-[#8B5CF6]" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5 text-[#8B5CF6]" aria-hidden="true" />
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
              {isRegister ? 'Create your account' : 'Sign in to continue'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {isRegister
                ? 'Register directly with your email and password to analyze jobs, save roles, and track your history.'
                : 'Enter your email and password to access your job verification dashboard.'}
            </p>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs text-[#FCA5A5] leading-relaxed"
            >
              {displayedError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {isRegister && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? 'Minimum 8 characters' : 'Enter your password'}
                  className="glass-input w-full rounded-xl pl-3.5 pr-10 py-2.5 text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-60 mt-2"
            >
              <span>
                {submitting
                  ? isRegister
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isRegister
                    ? 'Create Account'
                    : 'Sign In'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="pt-4 border-t border-white/8 text-center text-sm text-slate-400">
            {isRegister ? (
              <>
                Already have an account?{' '}
                <RouteLink
                  to="/login"
                  onClick={() => {
                    setLocalError(null);
                    clearError();
                  }}
                  className="text-[#06B6D4] hover:text-white font-medium"
                >
                  Sign in
                </RouteLink>
              </>
            ) : (
              <>
                New to TrustHire?{' '}
                <RouteLink
                  to="/register"
                  onClick={() => {
                    setLocalError(null);
                    clearError();
                  }}
                  className="text-[#06B6D4] hover:text-white font-medium"
                >
                  Create account
                </RouteLink>
              </>
            )}
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
