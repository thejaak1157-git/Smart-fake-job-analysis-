import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, FileSearch, Lock, Scale, ShieldAlert, ShieldCheck } from 'lucide-react';
import { PublicShell } from '../components/PublicShell.tsx';
import { RouteLink } from '../components/Router.tsx';
import { useAuth } from '../components/AuthContext.tsx';

interface PublicRule {
  id: number;
  ruleKey: string;
  name: string;
  category: string;
  description: string;
  weight: number;
  isEnabled: boolean;
}

export function LandingPage() {
  const { profile } = useAuth();
  const [rules, setRules] = useState<PublicRule[]>([]);
  const [activeRuleCount, setActiveRuleCount] = useState<number>(10);
  const [totalAnalyzed, setTotalAnalyzed] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/public/summary')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setRules(Array.isArray(data.rules) ? data.rules : []);
        if (typeof data.activeRuleCount === 'number') setActiveRuleCount(data.activeRuleCount);
        if (typeof data.totalAnalyzed === 'number') setTotalAnalyzed(data.totalAnalyzed);
      })
      .catch(() => {
        // Keep clean initial view if summary fails
      });
    return () => {
      active = false;
    };
  }, []);

  const howItWorks = [
    {
      num: '01',
      title: 'Paste the job details',
      detail:
        'Enter the company name, title, salary range, recruiter email, website, application URL, and full advertisement text.',
    },
    {
      num: '02',
      title: 'Normalize and validate',
      detail:
        'The server trims formatting noise, validates email syntax and URL schemes, parses salary ranges, and checks for duplicates.',
    },
    {
      num: '03',
      title: 'Run weighted rule checks',
      detail:
        'Every enabled verification rule evaluates the posting deterministically—no black-box models, hidden scoring, or AI guesswork.',
    },
    {
      num: '04',
      title: 'Review risk and safety advice',
      detail:
        'Receive a clear 0–100 risk score, exact matched warning evidence, positive indicators, and safety precautions before applying.',
    },
  ];

  const safetyTips = [
    {
      title: 'Never pay to apply or onboard',
      text: 'Legitimate employers never ask candidates for registration fees, security deposits, ID card payments, or training charges.',
    },
    {
      title: 'Verify the recruiter email domain',
      text: 'Cross-check free email providers (@gmail.com, @yahoo.com) or mismatched domains against the company’s official website.',
    },
    {
      title: 'Question unusually high entry-level pay',
      text: 'Ads promising senior-level daily or weekly earnings with zero experience and no interview deserve thorough independent checks.',
    },
    {
      title: 'Avoid shortened or chat-only links',
      text: 'Be cautious when asked to apply solely via WhatsApp, Telegram, bit.ly links, or unencrypted HTTP forms.',
    },
  ];

  return (
    <PublicShell>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="text-xs font-medium text-[#06B6D4] mb-4">
              Rule-Based Verification · Zero Machine Learning
            </div>
            <h1 className="font-display headline-balance text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#F8FAFC] leading-[1.08]">
              Discover Opportunities. Avoid Job Scams.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Evaluate job advertisements against transparent, predefined verification rules. Check
              recruiter domains, payment red flags, salary realism, and external link safety before
              sharing personal details.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <RouteLink
                to={profile ? '/submit' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Analyze Job</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </RouteLink>
              <RouteLink
                to="/about"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-slate-200 hover:text-white glass-interactive rounded-xl whitespace-nowrap shrink-0"
              >
                <span>How Rules Work</span>
              </RouteLink>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="glass-surface rounded-2xl overflow-hidden h-full min-h-[280px] sm:min-h-[340px] relative">
              <img
                src="/src/assets/images/hero_verification_glass_1798616513337.jpg"
                alt="Translucent geometric glass prism architecture representing transparent job verification"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/75 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-[#F8FAFC]">
                    Transparent Weighted Scoring
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    0–20 Low Risk · 21–50 Medium Risk · 51–100 High Risk
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width factual summary strip */}
        <div className="mt-10 grid sm:grid-cols-3 gap-5 border-t border-white/8 pt-8">
          <div>
            <div className="font-mono font-tabular text-2xl font-semibold text-[#F8FAFC]">
              {activeRuleCount}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Active rule-based checks stored in PostgreSQL
            </div>
          </div>
          <div>
            <div className="font-mono font-tabular text-2xl font-semibold text-[#F8FAFC]">
              {totalAnalyzed !== null ? totalAnalyzed : '—'}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Job advertisements verified in this workspace
            </div>
          </div>
          <div>
            <div className="font-mono font-tabular text-2xl font-semibold text-[#F8FAFC]">
              0% AI / ML
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Every warning cites the exact rule and matched text
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/8">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
            How It Works
          </h2>
          <p className="text-slate-400 mt-2 text-base">
            Four clear validation steps turn raw job text into an auditable risk breakdown.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {howItWorks.map((step) => (
            <div key={step.num} className="glass-surface rounded-2xl p-6 flex flex-col">
              <div className="font-mono font-tabular text-xs font-semibold text-[#06B6D4]">
                {step.num}
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F8FAFC] mt-3">
                {step.title}
              </h3>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose Us / Features Bento */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/8">
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 glass-surface rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
                Built for clarity, not black-box guesses
              </h2>
              <p className="text-slate-300 mt-3 text-base leading-relaxed max-w-xl">
                Job seekers should know exactly why an offer looks risky. Every point added to the
                risk score maps directly to an admin-configurable rule, email domain check, salary
                comparison, or URL safety rule.
              </p>
            </div>

            <div className="mt-8 grid sm:grid-cols-2 gap-5 pt-6 border-t border-white/8">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                  <Scale className="w-4 h-4 text-[#8B5CF6]" aria-hidden="true" />
                  <span>Weighted Risk Bands</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  High-severity financial red flags carry heavier weights than missing optional
                  details.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                  <Lock className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
                  <span>Safe External Links</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  The platform never auto-redirects you to suspicious recruiter URLs without an
                  explicit safety prompt.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                  <FileSearch className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
                  <span>Duplicate Detection</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Normalized hashes detect when identical listings are resubmitted across your
                  history.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                  <ShieldCheck className="w-4 h-4 text-[#8B5CF6]" aria-hidden="true" />
                  <span>Admin Rule Controls</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Authorized administrators update keywords, weights, and enabled rules directly in
                  the database.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 glass-surface rounded-2xl overflow-hidden flex flex-col">
            <div className="h-56 sm:h-64 lg:h-full min-h-[260px] relative">
              <img
                src="/src/assets/images/safety_shield_editorial_1798616512942.jpg"
                alt="Frosted optical glass block refracting violet and cyan light beams"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/90 via-[#0B1020]/30 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 space-y-2">
                <div className="text-sm font-semibold text-[#F8FAFC]">
                  Risk Indicator, Not Proof
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  A low score means no configured warning rules matched—it never guarantees
                  authenticity. Always verify employers independently before signing or sharing IDs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Rules Overview */}
      <section id="rules" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
              Predefined Verification Rules
            </h2>
            <p className="text-slate-400 mt-2 text-base">
              Live rule weights currently loaded from the verification database.
            </p>
          </div>
          <RouteLink
            to={profile ? '/submit' : '/login'}
            className="text-sm font-medium text-[#06B6D4] hover:text-white transition-colors whitespace-nowrap"
          >
            Test a job posting →
          </RouteLink>
        </div>

        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                  <th className="py-3.5 px-5">Rule</th>
                  <th className="py-3.5 px-5">Category</th>
                  <th className="py-3.5 px-5">What It Checks</th>
                  <th className="py-3.5 px-5 text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {rules.map((rule) => (
                  <tr key={rule.ruleKey} className="hover:bg-white/[0.025] transition-colors">
                    <td className="py-3.5 px-5 font-medium text-[#F8FAFC] whitespace-nowrap">
                      {rule.name}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-400 whitespace-nowrap">
                      {rule.category}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-300 leading-relaxed max-w-md">
                      {rule.description}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-tabular text-xs font-semibold text-[#8B5CF6] whitespace-nowrap">
                      +{rule.weight} pts
                    </td>
                  </tr>
                ))}
                {rules.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 px-5 text-center text-sm text-slate-400">
                      Loading active verification rules…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Safety Tips */}
      <section id="safety-tips" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/8">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
            Candidate Safety Tips
          </h2>
          <p className="text-slate-400 mt-2 text-base">
            Combine automated rule checks with practical verification habits.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {safetyTips.map((tip) => (
            <div key={tip.title} className="glass-surface rounded-2xl p-6 flex items-start gap-4">
              <ShieldAlert className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-display text-base font-semibold text-[#F8FAFC]">{tip.title}</h3>
                <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">{tip.text}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="mt-14 glass-surface rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h3 className="font-display text-2xl font-bold text-[#F8FAFC]">
              Ready to verify a job offer?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Create your account to analyze advertisements, save promising roles, and maintain a
              private history of external application links.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <RouteLink
              to={profile ? '/submit' : '/register'}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-xl transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{profile ? 'Submit Job Now' : 'Get Started'}</span>
            </RouteLink>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
