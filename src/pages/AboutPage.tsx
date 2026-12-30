import { CheckCircle2, Lock, Scale, ShieldCheck } from 'lucide-react';
import { PublicShell } from '../components/PublicShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { useAuth } from '../components/AuthContext.tsx';
import { DownloadDocButton } from '../components/DownloadDocButton.tsx';

export function AboutPage() {
  const { profile } = useAuth();

  return (
    <PublicShell>
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20 space-y-14">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="text-xs font-medium text-[#06B6D4] mb-3">About the System</div>
            <h1 className="font-display headline-balance text-4xl sm:text-5xl font-bold tracking-tight text-[#F8FAFC] leading-[1.1]">
              Transparent rules built to protect job seekers
            </h1>
            <p className="mt-5 text-base text-slate-300 leading-relaxed">
              The Smart Fake Job Detection System helps candidates review unfamiliar job postings
              before replying or submitting personal documents. Every evaluation relies solely on
              auditable rule validation—email domain checks, financial fee detection, salary
              realism checks, keyword matching, and URL inspection—without black-box machine
              learning or external AI APIs.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <RouteLink
                to={profile ? '/submit' : '/register'}
                className="inline-flex items-center px-5 py-3 text-sm font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-xl transition-colors whitespace-nowrap"
              >
                {profile ? 'Analyze a Job Posting' : 'Create Free Account'}
              </RouteLink>
              <DownloadDocButton label="Download PDF Docs" />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="glass-surface rounded-2xl overflow-hidden h-full min-h-[280px]">
              <img
                src="/src/assets/images/about_security_workspace_1798616514175.jpg"
                alt="Modern dark verification studio with frosted glass partitions"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Scoring Bands */}
        <section className="space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Risk Classification Scale
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            <div className="glass-surface rounded-2xl p-6 space-y-2">
              <div className="font-mono font-tabular text-sm font-semibold text-[#22C55E]">
                0 – 20 Points · Low Risk
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                No major warning signs detected by our active rule set. Candidates should still
                confirm employer registration and interview details independently.
              </p>
            </div>
            <div className="glass-surface rounded-2xl p-6 space-y-2">
              <div className="font-mono font-tabular text-sm font-semibold text-[#F59E0B]">
                21 – 50 Points · Medium Risk
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Further verification recommended. One or more details—such as a free email domain,
                missing website, or vague description—warrant a closer look.
              </p>
            </div>
            <div className="glass-surface rounded-2xl p-6 space-y-2">
              <div className="font-mono font-tabular text-sm font-semibold text-[#EF4444]">
                51 – 100 Points · High Risk
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Multiple suspicious indicators detected, often involving upfront fee requests,
                unrealistic pay claims, or unverified application links.
              </p>
            </div>
          </div>
        </section>

        {/* Core Commitments */}
        <section className="glass-surface rounded-2xl p-7 sm:p-9 grid md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <Scale className="w-5 h-5 text-[#8B5CF6]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Risk Assessment, Not Proof
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Scores highlight observable patterns in submitted text. They never guarantee that a
              company is legitimate or prove that an advertiser is committing fraud.
            </p>
          </div>
          <div className="space-y-2">
            <Lock className="w-5 h-5 text-[#06B6D4]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Protected Accounts & Data
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Authenticated routes verify identity tokens on the server, enforce strict role-based
              access for administrators, and use parameterized relational database queries.
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#22C55E]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Safe Navigation Guardrails
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              External links are validated strictly for HTTP/HTTPS schemes and never opened
              automatically without an explicit confirmation prompt.
            </p>
          </div>
        </section>

        <div className="glass-surface rounded-2xl p-6 flex items-start gap-3 text-sm text-slate-300">
          <CheckCircle2 className="w-5 h-5 text-[#06B6D4] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong>Transparency Note:</strong> In this hosted environment, the backend runs on
            Node.js with Express and Cloud SQL for PostgreSQL using Drizzle ORM, implementing the
            complete deterministic rule engine, relational schema, and security safeguards.
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
