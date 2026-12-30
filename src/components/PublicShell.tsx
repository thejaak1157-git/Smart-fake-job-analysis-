import { ShieldCheck } from 'lucide-react';
import { RouteLink } from './Router.tsx';
import { useAuth } from './AuthContext.tsx';
import { DownloadDocButton } from './DownloadDocButton.tsx';

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();

  return (
    <div className="relative min-h-screen flex flex-col">
      <div className="aurora-canvas" aria-hidden="true">
        <div className="aurora-orb-one" />
        <div className="aurora-orb-two" />
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0B1020]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <RouteLink
            to="/"
            className="font-display text-lg font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <ShieldCheck className="w-5 h-5 text-[#8B5CF6]" aria-hidden="true" />
            <span>TrustHire</span>
          </RouteLink>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <RouteLink
              to="/about"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              About Us
            </RouteLink>
            <RouteLink
              to="/#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </RouteLink>
            <RouteLink
              to="/#rules"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Rules
            </RouteLink>
            <RouteLink
              to="/#safety-tips"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Safety Tips
            </RouteLink>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <RouteLink
              to={profile ? '/dashboard' : '/login'}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {profile ? 'Open Dashboard' : 'Sign In'}
            </RouteLink>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 border-t border-white/8 bg-[#0B1020]/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="font-display text-sm font-semibold text-[#F8FAFC]">
              Smart Fake Job Detection System
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Deterministic, rule-based job advertisement verification. Risk scores indicate warning
              signs detected by predefined rules and do not constitute proof that a job is genuine
              or fraudulent.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <RouteLink to="/" className="hover:text-white transition-colors whitespace-nowrap">
              Home
            </RouteLink>
            <RouteLink to="/about" className="hover:text-white transition-colors whitespace-nowrap">
              About Us
            </RouteLink>
            <RouteLink to="/register" className="hover:text-white transition-colors whitespace-nowrap">
              Register
            </RouteLink>
            <RouteLink to="/login" className="hover:text-white transition-colors whitespace-nowrap">
              Login
            </RouteLink>
            <DownloadDocButton variant="link" label="Download PDF" />
          </div>
        </div>
      </footer>
    </div>
  );
}
