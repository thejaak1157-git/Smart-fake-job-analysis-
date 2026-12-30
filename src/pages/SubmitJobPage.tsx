import { useState } from 'react';
import { ArrowRight, RotateCcw, ShieldCheck } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useRouter } from '../components/Router.tsx';
import { authFetch } from '../lib/firebase.ts';

interface JobFormState {
  companyName: string;
  jobTitle: string;
  jobLocation: string;
  salaryRange: string;
  experienceRequired: string;
  employmentType: string;
  jobDescription: string;
  recruiterEmail: string;
  companyWebsite: string;
  applicationLink: string;
}

const EMPTY_FORM: JobFormState = {
  companyName: '',
  jobTitle: '',
  jobLocation: '',
  salaryRange: '',
  experienceRequired: '',
  employmentType: 'Full-Time',
  jobDescription: '',
  recruiterEmail: '',
  companyWebsite: '',
  applicationLink: '',
};

const SAMPLE_CORPORATE_POSTING: JobFormState = {
  companyName: 'Northwind Cloud Systems',
  jobTitle: 'Junior Software Engineer',
  jobLocation: 'Bengaluru, Hybrid',
  salaryRange: '₹8,00,000 - ₹12,00,000 per year',
  experienceRequired: '1–2 years',
  employmentType: 'Full-Time',
  jobDescription:
    'We are looking for a Junior Software Engineer to help build and maintain REST APIs and customer dashboards. Responsibilities include writing TypeScript and PostgreSQL queries, collaborating with senior engineers on code reviews, writing automated unit tests, and supporting sprint deployments. Requirements include a degree in computer science or equivalent experience, familiarity with Git, SQL, and web security fundamentals. Candidates will participate in two technical interviews and a team conversation before an offer is extended.',
  recruiterEmail: 'careers@northwindcloud.example',
  companyWebsite: 'https://www.northwindcloud.example',
  applicationLink: 'https://careers.northwindcloud.example/jobs/junior-engineer',
};

const SAMPLE_SUSPICIOUS_POSTING: JobFormState = {
  companyName: 'Confidential Company',
  jobTitle: 'Urgent Remote Data Entry Executive',
  jobLocation: 'Work From Home',
  salaryRange: '$5,000 per week',
  experienceRequired: 'No experience required',
  employmentType: 'Part-Time',
  jobDescription:
    'Urgent hiring today! Work 2 hours daily with guaranteed income and no interview required. Simple typing and copy paste job with immediate joining guaranteed. Pay a refundable registration fee of $45 via UPI transfer or cryptocurrency wallet to activate your onboarding portal. Limited slots available, contact on WhatsApp only or DM me now for direct joining.',
  recruiterEmail: 'hr.fastjobs2026@gmail.com',
  companyWebsite: '',
  applicationLink: 'https://bit.ly/apply-urgent-job-now',
};

export function SubmitJobPage() {
  const { navigate } = useRouter();
  const [form, setForm] = useState<JobFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends keyof JobFormState>(key: K, value: JobFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    // Light client-side feedback before authoritative server validation
    const clientErrors: Record<string, string> = {};
    if (!form.companyName.trim()) clientErrors.companyName = 'Company name is required.';
    if (!form.jobTitle.trim()) clientErrors.jobTitle = 'Job title is required.';
    if (!form.jobLocation.trim()) clientErrors.jobLocation = 'Job location is required.';
    if (!form.salaryRange.trim()) clientErrors.salaryRange = 'Salary range is required.';
    if (!form.experienceRequired.trim())
      clientErrors.experienceRequired = 'Experience requirement is required.';
    if (!form.recruiterEmail.trim() || !form.recruiterEmail.includes('@')) {
      clientErrors.recruiterEmail = 'Enter a valid recruiter email address.';
    }
    if (form.jobDescription.trim().length < 15) {
      clientErrors.jobDescription = 'Provide at least 15 characters describing the role.';
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Please review the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/jobs', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(data.error || 'Could not analyze job advertisement.');
        setSubmitting(false);
        return;
      }
      navigate(`/results/${data.job.id}`);
    } catch {
      setFormError('Network error while submitting job for verification. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell title="Submit Job for Analysis" breadcrumb="Workspace / Analyze Job">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
            Paste the advertisement details below. The backend validates formatting, checks for
            duplicates, and runs every enabled rule in PostgreSQL to generate a weighted risk score.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setForm(SAMPLE_CORPORATE_POSTING);
                setFieldErrors({});
                setFormError(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-200 glass-interactive rounded-lg whitespace-nowrap"
            >
              Fill Standard Sample
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(SAMPLE_SUSPICIOUS_POSTING);
                setFieldErrors({});
                setFormError(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-[#FCA5A5] glass-interactive rounded-lg whitespace-nowrap"
            >
              Fill Risky Sample
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="glass-surface rounded-2xl p-6 sm:p-8 space-y-6" noValidate>
          {formError && (
            <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs text-[#FCA5A5]">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="companyName" className="block text-xs font-medium text-slate-300 mb-1.5">
                Company Name *
              </label>
              <input
                id="companyName"
                type="text"
                value={form.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder="e.g. Acme Software Pvt. Ltd."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.companyName && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.companyName}</p>
              )}
            </div>

            <div>
              <label htmlFor="jobTitle" className="block text-xs font-medium text-slate-300 mb-1.5">
                Job Title *
              </label>
              <input
                id="jobTitle"
                type="text"
                value={form.jobTitle}
                onChange={(e) => updateField('jobTitle', e.target.value)}
                placeholder="e.g. Frontend Developer"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.jobTitle && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.jobTitle}</p>
              )}
            </div>

            <div>
              <label htmlFor="jobLocation" className="block text-xs font-medium text-slate-300 mb-1.5">
                Job Location *
              </label>
              <input
                id="jobLocation"
                type="text"
                value={form.jobLocation}
                onChange={(e) => updateField('jobLocation', e.target.value)}
                placeholder="e.g. Remote, Mumbai, London"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.jobLocation && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.jobLocation}</p>
              )}
            </div>

            <div>
              <label htmlFor="salaryRange" className="block text-xs font-medium text-slate-300 mb-1.5">
                Salary Range *
              </label>
              <input
                id="salaryRange"
                type="text"
                value={form.salaryRange}
                onChange={(e) => updateField('salaryRange', e.target.value)}
                placeholder="e.g. ₹6,00,000 - ₹9,00,000 per year"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.salaryRange && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.salaryRange}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="experienceRequired"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Experience Required *
              </label>
              <input
                id="experienceRequired"
                type="text"
                value={form.experienceRequired}
                onChange={(e) => updateField('experienceRequired', e.target.value)}
                placeholder="e.g. 2–4 years or Fresher"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.experienceRequired && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.experienceRequired}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="employmentType"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Employment Type *
              </label>
              <select
                id="employmentType"
                value={form.employmentType}
                onChange={(e) => updateField('employmentType', e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Freelance">Freelance</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="recruiterEmail"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Recruiter Email *
              </label>
              <input
                id="recruiterEmail"
                type="email"
                value={form.recruiterEmail}
                onChange={(e) => updateField('recruiterEmail', e.target.value)}
                placeholder="e.g. hr@company.com"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.recruiterEmail && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.recruiterEmail}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="companyWebsite"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Company Website (optional)
              </label>
              <input
                id="companyWebsite"
                type="url"
                value={form.companyWebsite}
                onChange={(e) => updateField('companyWebsite', e.target.value)}
                placeholder="https://www.company.com"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.companyWebsite && (
                <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.companyWebsite}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="applicationLink"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Application Link (optional)
            </label>
            <input
              id="applicationLink"
              type="url"
              value={form.applicationLink}
              onChange={(e) => updateField('applicationLink', e.target.value)}
              placeholder="https://careers.company.com/apply/123"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            {fieldErrors.applicationLink && (
              <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.applicationLink}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="jobDescription" className="block text-xs font-medium text-slate-300">
                Job Description *
              </label>
              <span className="text-xs text-slate-500 font-tabular">
                {form.jobDescription.trim() ? form.jobDescription.trim().split(/\s+/).length : 0} words
              </span>
            </div>
            <textarea
              id="jobDescription"
              rows={6}
              value={form.jobDescription}
              onChange={(e) => updateField('jobDescription', e.target.value)}
              placeholder="Paste the complete job responsibilities, qualifications, payment terms, and instructions…"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed resize-y"
            />
            {fieldErrors.jobDescription && (
              <p className="text-xs text-[#EF4444] mt-1">{fieldErrors.jobDescription}</p>
            )}
          </div>

          <div className="pt-4 border-t border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#06B6D4] shrink-0" aria-hidden="true" />
              <span>Analyzed using deterministic rules stored in the database.</span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setFieldErrors({});
                  setFormError(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white rounded-xl border border-white/10 hover:bg-white/5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <span>{submitting ? 'Analyzing…' : 'Run Rule Analysis'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </WorkspaceShell>
  );
}
