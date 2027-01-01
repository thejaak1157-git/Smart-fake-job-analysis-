import { useState } from 'react';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { PublicShell } from '../components/PublicShell.tsx';
import { RouteLink, useRouter } from '../components/Router.tsx';
import { useAuth } from '../components/AuthContext.tsx';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { signIn, signInRedirect, error, errorCode, clearError, profile } = useAuth();
  const { navigate } = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const isRegister = mode === 'register';
  const popupIssue =
    errorCode === 'auth/popup-blocked' ||
    errorCode === 'auth/popup-closed-by-user' ||
    errorCode === 'auth/operation-not-supported-in-this-environment' ||
    errorCode === 'auth/web-storage-unsupported';

  const handleGoogleAuth = async () => {
    setSubmitting(true);
    clearError();
    const user = await signIn();
    setSubmitting(false);
    if (user) {
      navigate(user.isAdmin && !isRegister ? '/admin' : '/dashboard');
    }
  };

  const handleRedirectAuth = async () => {
    setRedirecting(true);
    clearError();
    await signInRedirect();
    setRedirecting(false);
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
      <div className="max-w-lg mx-auto px-5 py-16 sm:py-24">
        <div className="glass-surface-strong rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-5 h-5 text-[#8B5CF6]" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
              {isRegister ? 'Create your account' : 'Sign in to continue'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {isRegister
                ? 'Save analyzed job postings, track application links, and review your risk history securely.'
                : 'Access your personal job verification dashboard, saved roles, or authorized admin console.'}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs text-[#FCA5A5] leading-relaxed">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={submitting || redirecting}
              className="w-full inline-flex items-center justify-center gap-3 py-3 px-5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Connecting securely…'
                  : isRegister
                    ? 'Register with Google'
                    : 'Sign In with Google'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleRedirectAuth}
              disabled={submitting || redirecting}
              className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-medium transition-colors disabled:opacity-60 ${
                popupIssue
                  ? 'bg-[#06B6D4]/15 border border-[#06B6D4]/50 text-[#67E8F9] hover:bg-[#06B6D4]/25'
                  : 'glass-interactive text-slate-300 hover:text-white'
              }`}
            >
              {redirecting ? 'Redirecting to Google…' : 'Having trouble on mobile? Sign in with redirect'}
            </button>
          </div>

          <div className="pt-4 border-t border-white/8 space-y-3 text-xs text-slate-400 leading-relaxed">
            <p>
              If opening from another phone or app browser (such as WhatsApp or Instagram), open the
              page in Chrome or Safari and use <span className="text-slate-200">Sign in with redirect</span>{' '}
              if popups are blocked.
            </p>
            <p>
              Authentication is verified cryptographically via Firebase Google Sign-In so no raw
              passwords are stored in our application database.
            </p>
            <p>
              Administrator routes are protected by role-based access control backed by the
              PostgreSQL <span className="font-mono text-slate-300">admins</span> table.
            </p>
          </div>

          <div className="text-center text-sm text-slate-400 pt-2">
            {isRegister ? (
              <>
                Already have an account?{' '}
                <RouteLink to="/login" className="text-[#06B6D4] hover:text-white font-medium">
                  Sign in
                </RouteLink>
              </>
            ) : (
              <>
                New to Smart Job Detection?{' '}
                <RouteLink to="/register" className="text-[#06B6D4] hover:text-white font-medium">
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
