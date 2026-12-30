import crypto from 'node:crypto';
import type { PositiveIndicator, ValidationSummary, WarningSign } from '../db/schema.ts';
import { DEFAULT_DETECTION_RULES, RISK_DISCLAIMER } from './default-rules.ts';

export interface ActiveRule {
  ruleKey: string;
  name: string;
  category: string;
  description: string;
  weight: number;
  keywords: string[];
  isEnabled: boolean;
}

export interface RawJobInput {
  companyName: string;
  jobTitle: string;
  jobLocation: string;
  salaryRange: string;
  experienceRequired: string;
  employmentType: string;
  jobDescription: string;
  recruiterEmail: string;
  companyWebsite?: string;
  applicationLink?: string;
}

export interface NormalizedJobData {
  companyName: string;
  jobTitle: string;
  jobLocation: string;
  salaryRange: string;
  salaryMin: number | null;
  salaryMax: number | null;
  experienceRequired: string;
  employmentType: string;
  jobDescription: string;
  recruiterEmail: string;
  companyWebsite: string;
  applicationLink: string;
  normalizedHash: string;
}

export interface DetectionAnalysisOutput {
  riskScore: number;
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  classificationMessage: string;
  warningSigns: WarningSign[];
  positiveIndicators: PositiveIndicator[];
  safetyPrecautions: string[];
  validationSummary: ValidationSummary;
  disclaimer: string;
}

export function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

export function cleanMultilineText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email.trim());
}

export function extractEmailDomain(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

export function parseSafeHttpUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function normalizeRootDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/^www\./, '');
  const parts = clean.split('.');
  if (parts.length <= 2) return clean;
  // Handle common two-level public suffixes like co.in, co.uk, com.au
  const lastTwo = parts.slice(-2).join('.');
  const twoLevelSuffixes = new Set(['co.in', 'co.uk', 'com.au', 'co.jp', 'org.uk', 'net.in']);
  if (twoLevelSuffixes.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export interface ParsedSalary {
  min: number | null;
  max: number | null;
  annualizedMaxUsdEquivalent: number | null;
  period: 'hour' | 'day' | 'week' | 'month' | 'year' | 'unknown';
  currency: 'USD' | 'INR' | 'EUR' | 'GBP' | 'UNKNOWN';
  invalidRange: boolean;
  parsed: boolean;
}

export function parseSalaryRange(raw: string): ParsedSalary {
  const text = raw.toLowerCase().replace(/,/g, '').trim();
  if (!text) {
    return {
      min: null,
      max: null,
      annualizedMaxUsdEquivalent: null,
      period: 'unknown',
      currency: 'UNKNOWN',
      invalidRange: false,
      parsed: false,
    };
  }

  let currency: ParsedSalary['currency'] = 'UNKNOWN';
  if (text.includes('₹') || text.includes('inr') || text.includes('rs') || text.includes('lpa') || text.includes('lakh')) {
    currency = 'INR';
  } else if (text.includes('€') || text.includes('eur')) {
    currency = 'EUR';
  } else if (text.includes('£') || text.includes('gbp')) {
    currency = 'GBP';
  } else if (text.includes('$') || text.includes('usd')) {
    currency = 'USD';
  }

  let period: ParsedSalary['period'] = 'unknown';
  if (/(per\s*hour|\/hr|\/hour|hourly)/.test(text)) period = 'hour';
  else if (/(per\s*day|\/day|daily)/.test(text)) period = 'day';
  else if (/(per\s*week|\/wk|\/week|weekly)/.test(text)) period = 'week';
  else if (/(per\s*month|\/mo|\/month|monthly|p\.m\.)/.test(text)) period = 'month';
  else if (/(per\s*year|\/yr|\/year|annual|annually|p\.a\.|lpa)/.test(text)) period = 'year';

  // Extract numeric tokens with optional k / lakh / m multipliers
  const matches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(k|m|lakh|lakhs|lac|lpa|cr|crore)?/gi)];
  const numbers: number[] = [];

  for (const m of matches) {
    let val = parseFloat(m[1]);
    if (!Number.isFinite(val)) continue;
    const unit = (m[2] || '').toLowerCase();
    if (unit === 'k') val *= 1000;
    else if (unit === 'm') val *= 1_000_000;
    else if (unit === 'lakh' || unit === 'lakhs' || unit === 'lac' || unit === 'lpa') val *= 100_000;
    else if (unit === 'cr' || unit === 'crore') val *= 10_000_000;
    numbers.push(Math.round(val));
  }

  if (numbers.length === 0) {
    return {
      min: null,
      max: null,
      annualizedMaxUsdEquivalent: null,
      period,
      currency,
      invalidRange: false,
      parsed: false,
    };
  }

  const min = numbers[0];
  const max = numbers.length >= 2 ? numbers[1] : numbers[0];
  const invalidRange = numbers.length >= 2 && min > max;
  const effectiveMax = Math.max(min, max);

  // Convert heuristically to an approximate annual USD figure strictly for outlier rule thresholds
  let effectivePeriod = period;
  if (effectivePeriod === 'unknown') {
    if (currency === 'INR') {
      effectivePeriod = effectiveMax < 150_000 ? 'month' : 'year';
    } else if (effectiveMax <= 300) {
      effectivePeriod = 'hour';
    } else if (effectiveMax <= 12_000) {
      effectivePeriod = 'month';
    } else {
      effectivePeriod = 'year';
    }
  }

  let annual = effectiveMax;
  if (effectivePeriod === 'hour') annual = effectiveMax * 2080;
  else if (effectivePeriod === 'day') annual = effectiveMax * 260;
  else if (effectivePeriod === 'week') annual = effectiveMax * 52;
  else if (effectivePeriod === 'month') annual = effectiveMax * 12;

  const usdRate = currency === 'INR' ? 0.012 : currency === 'EUR' ? 1.08 : currency === 'GBP' ? 1.27 : 1;
  const annualizedMaxUsdEquivalent = Math.round(annual * usdRate);

  return {
    min,
    max,
    annualizedMaxUsdEquivalent,
    period: effectivePeriod,
    currency,
    invalidRange,
    parsed: true,
  };
}

export function validateAndNormalizeJobInput(input: RawJobInput): {
  valid: boolean;
  errors: Record<string, string>;
  normalized?: NormalizedJobData;
  parsedSalary?: ParsedSalary;
} {
  const companyName = cleanText(input.companyName);
  const jobTitle = cleanText(input.jobTitle);
  const jobLocation = cleanText(input.jobLocation);
  const salaryRange = cleanText(input.salaryRange);
  const experienceRequired = cleanText(input.experienceRequired);
  const employmentType = cleanText(input.employmentType);
  const jobDescription = cleanMultilineText(input.jobDescription);
  const recruiterEmail = cleanText(input.recruiterEmail).toLowerCase();
  const companyWebsite = cleanText(input.companyWebsite);
  const applicationLink = cleanText(input.applicationLink);

  const errors: Record<string, string> = {};

  if (!companyName) errors.companyName = 'Company name is required.';
  if (!jobTitle) errors.jobTitle = 'Job title is required.';
  if (!jobLocation) errors.jobLocation = 'Job location is required (e.g., Bengaluru or Remote).';
  if (!salaryRange) errors.salaryRange = 'Salary range is required.';
  if (!experienceRequired) errors.experienceRequired = 'Experience requirement is required.';
  if (!employmentType) errors.employmentType = 'Please select an employment type.';
  if (!jobDescription || jobDescription.length < 15) {
    errors.jobDescription = 'Please enter a job description (at least 15 characters).';
  }
  if (!recruiterEmail || !isValidEmail(recruiterEmail)) {
    errors.recruiterEmail = 'Please enter a valid recruiter email address.';
  }

  if (companyWebsite && !parseSafeHttpUrl(companyWebsite)) {
    errors.companyWebsite = 'Website must be a valid http:// or https:// URL.';
  }

  if (applicationLink && !parseSafeHttpUrl(applicationLink)) {
    errors.applicationLink = 'Application link must be a valid http:// or https:// URL.';
  }

  const parsedSalary = parseSalaryRange(salaryRange);
  if (parsedSalary.invalidRange) {
    errors.salaryRange = 'Salary range minimum cannot be greater than maximum.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const hashPayload = [
    companyName.toLowerCase(),
    jobTitle.toLowerCase(),
    recruiterEmail.toLowerCase(),
    jobLocation.toLowerCase(),
  ].join('|');

  const normalizedHash = crypto.createHash('sha256').update(hashPayload).digest('hex');

  return {
    valid: true,
    errors: {},
    parsedSalary,
    normalized: {
      companyName,
      jobTitle,
      jobLocation,
      salaryRange,
      salaryMin: parsedSalary.min,
      salaryMax: parsedSalary.max,
      experienceRequired,
      employmentType,
      jobDescription,
      recruiterEmail,
      companyWebsite,
      applicationLink,
      normalizedHash,
    },
  };
}

function findMatchingKeywords(haystack: string, keywords: string[]): string[] {
  const lower = haystack.toLowerCase();
  const hits: string[] = [];
  for (const rawKw of keywords) {
    const kw = rawKw.trim().toLowerCase();
    if (!kw) continue;
    if (lower.includes(kw)) {
      hits.push(rawKw.trim());
    }
  }
  return Array.from(new Set(hits));
}

function severityFromWeight(weight: number): 'low' | 'medium' | 'high' {
  if (weight >= 25) return 'high';
  if (weight >= 15) return 'medium';
  return 'low';
}

/**
 * Rule-Based Fake Job Detection Engine.
 * Uses strictly deterministic validation rules, keyword matching, email domain verification,
 * salary heuristics, URL safety rules, and weighted risk scoring.
 */
export function runRuleBasedDetection(
  job: NormalizedJobData,
  rulesInput: ActiveRule[],
  duplicateMeta: { isDuplicate: boolean; duplicateJobId?: number | null } = { isDuplicate: false },
): DetectionAnalysisOutput {
  const activeRules = (rulesInput.length > 0 ? rulesInput : DEFAULT_DETECTION_RULES).reduce(
    (map, rule) => {
      map.set(rule.ruleKey, rule);
      return map;
    },
    new Map<string, ActiveRule>(),
  );

  const warningSigns: WarningSign[] = [];
  const positiveIndicators: PositiveIndicator[] = [];
  const safetyPrecautions: string[] = [];

  const combinedText = `${job.jobTitle} ${job.companyName} ${job.salaryRange} ${job.experienceRequired} ${job.jobDescription}`;
  const lowerCompany = job.companyName.toLowerCase();
  const emailDomain = extractEmailDomain(job.recruiterEmail);
  const websiteUrl = parseSafeHttpUrl(job.companyWebsite);
  const applyUrl = parseSafeHttpUrl(job.applicationLink);
  const parsedSalary = parseSalaryRange(job.salaryRange);
  const wordCount = job.jobDescription.split(/\s+/).filter(Boolean).length;

  const missingFields: string[] = [];
  if (!job.companyWebsite) missingFields.push('Company website');
  if (!job.applicationLink) missingFields.push('Application link');

  const triggerRule = (
    ruleKey: string,
    evidence: string,
    explanation: string,
    customSeverity?: 'low' | 'medium' | 'high',
  ) => {
    const rule = activeRules.get(ruleKey);
    if (!rule || !rule.isEnabled) return;
    warningSigns.push({
      ruleKey: rule.ruleKey,
      title: rule.name,
      category: rule.category,
      points: Math.max(0, Math.round(rule.weight)),
      severity: customSeverity || severityFromWeight(rule.weight),
      evidence,
      explanation,
    });
  };

  // Rule 1: Missing or vague company information
  const companyRule = activeRules.get('missing_company_info');
  if (companyRule?.isEnabled) {
    const vagueCompanyHit = companyRule.keywords.find(
      (kw) => lowerCompany === kw.toLowerCase() || lowerCompany.includes(kw.toLowerCase()),
    );
    if (job.companyName.length < 3 || vagueCompanyHit) {
      triggerRule(
        'missing_company_info',
        vagueCompanyHit
          ? `Company name contains vague term: "${vagueCompanyHit}"`
          : `Company name is unusually short ("${job.companyName}")`,
        'Legitimate employers normally identify their registered business name clearly so candidates can verify their presence.',
      );
    } else {
      positiveIndicators.push({
        title: 'Identifiable Company Name',
        detail: `"${job.companyName}" provides a specific employer name for independent lookup.`,
      });
    }
  }

  // Rule 2: Suspicious recruiter email domain
  const emailRule = activeRules.get('suspicious_email_domain');
  if (emailRule?.isEnabled) {
    const suspiciousDomains = new Set(emailRule.keywords.map((k) => k.trim().toLowerCase()));
    if (!isValidEmail(job.recruiterEmail)) {
      triggerRule(
        'suspicious_email_domain',
        `Malformed recruiter email: "${job.recruiterEmail}"`,
        'The recruiter contact address failed standard email format verification.',
        'high',
      );
    } else if (suspiciousDomains.has(emailDomain)) {
      triggerRule(
        'suspicious_email_domain',
        `Recruiter email uses public/free domain "@${emailDomain}"`,
        'Established organizations generally communicate through a verified corporate domain rather than a personal or disposable email service.',
      );
    } else {
      const websiteDomain = websiteUrl ? normalizeRootDomain(websiteUrl.hostname) : '';
      const emailRoot = normalizeRootDomain(emailDomain);
      if (websiteDomain && emailRoot === websiteDomain) {
        positiveIndicators.push({
          title: 'Corporate Email Domain Match',
          detail: `Recruiter email (@${emailDomain}) matches the company website domain (${websiteDomain}).`,
        });
      } else if (websiteDomain && emailRoot !== websiteDomain) {
        triggerRule(
          'suspicious_email_domain',
          `Email domain "@${emailDomain}" does not match company website "${websiteDomain}"`,
          'A mismatch between the recruiter email domain and the listed company website can indicate impersonation or an unverified third-party recruiter.',
          'medium',
        );
      } else {
        positiveIndicators.push({
          title: 'Custom Recruiter Email Domain',
          detail: `Recruiter uses a non-generic email domain (@${emailDomain}).`,
        });
      }
    }
  }

  // Rule 3: Unrealistic salary claims
  const salaryRule = activeRules.get('unrealistic_salary');
  if (salaryRule?.isEnabled) {
    const salaryPhraseHits = findMatchingKeywords(combinedText, salaryRule.keywords);
    const annualized = parsedSalary.annualizedMaxUsdEquivalent;
    const isExtremeSalary = annualized !== null && annualized >= 350_000;
    const isSuspiciousDaily =
      parsedSalary.period === 'day' &&
      parsedSalary.max !== null &&
      ((parsedSalary.currency === 'INR' && parsedSalary.max >= 15_000) ||
        (parsedSalary.currency !== 'INR' && parsedSalary.max >= 1000));

    if (salaryPhraseHits.length > 0 || isExtremeSalary || isSuspiciousDaily) {
      const evidenceParts: string[] = [];
      if (salaryPhraseHits.length > 0) {
        evidenceParts.push(`Matched phrases: ${salaryPhraseHits.slice(0, 4).join(', ')}`);
      }
      if (isExtremeSalary) {
        evidenceParts.push(`Listed pay "${job.salaryRange}" exceeds standard annual benchmarks`);
      }
      if (isSuspiciousDaily) {
        evidenceParts.push(`Unusually high daily payout listed ("${job.salaryRange}")`);
      }
      triggerRule(
        'unrealistic_salary',
        evidenceParts.join(' · '),
        'Fraudulent job listings often attract applicants with exaggerated compensation promises or guaranteed daily/weekly earnings.',
      );
    } else if (parsedSalary.parsed && !parsedSalary.invalidRange) {
      positiveIndicators.push({
        title: 'Structured Salary Information',
        detail: `Compensation ("${job.salaryRange}") follows a standard format without exaggerated payout claims.`,
      });
    }
  }

  // Rule 4: Requests for registration fees
  const regFeeRule = activeRules.get('registration_fee');
  if (regFeeRule?.isEnabled) {
    const regFeeHits = findMatchingKeywords(combinedText, regFeeRule.keywords);
    if (regFeeHits.length > 0) {
      triggerRule(
        'registration_fee',
        `Detected fee terms: ${regFeeHits.slice(0, 4).join(', ')}`,
        'Genuine employers do not charge applicants registration, onboarding, ID card, or refundable deposit fees to apply or join.',
        'high',
      );
    }
  }

  // Rule 5: Requests for advance payments
  const advanceRule = activeRules.get('advance_payment');
  if (advanceRule?.isEnabled) {
    const advanceHits = findMatchingKeywords(combinedText, advanceRule.keywords);
    if (advanceHits.length > 0) {
      triggerRule(
        'advance_payment',
        `Detected payment terms: ${advanceHits.slice(0, 4).join(', ')}`,
        'Requests for wire transfers, gift cards, cryptocurrency, UPI transfers, or buying equipment upfront are strong indicators of employment scams.',
        'high',
      );
    }
  }

  // Rule 6: No company website
  const websiteRule = activeRules.get('no_company_website');
  if (websiteRule?.isEnabled) {
    if (!job.companyWebsite) {
      triggerRule(
        'no_company_website',
        'No company website URL was provided in the advertisement.',
        'Without an official website, it is harder to verify that the hiring company exists and operates legitimately.',
      );
    } else if (!websiteUrl) {
      triggerRule(
        'no_company_website',
        `Invalid company website format: "${job.companyWebsite}"`,
        'The listed website address could not be parsed as a valid web URL.',
      );
    } else {
      const lowerHost = websiteUrl.hostname.toLowerCase();
      const freeHostHit = websiteRule.keywords.find((kw) => lowerHost.includes(kw.toLowerCase()));
      if (freeHostHit) {
        triggerRule(
          'no_company_website',
          `Company website uses free/shortened host "${freeHostHit}"`,
          'Legitimate organizations typically operate from a dedicated corporate domain rather than free blogging or URL-shortening hosts.',
        );
      } else if (websiteUrl.protocol === 'https:') {
        positiveIndicators.push({
          title: 'HTTPS Company Website Listed',
          detail: `Employer lists an encrypted website (${websiteUrl.hostname}).`,
        });
      }
    }
  }

  // Rule 7: Suspicious job description keywords
  const keywordRule = activeRules.get('suspicious_keywords');
  if (keywordRule?.isEnabled) {
    const kwHits = findMatchingKeywords(combinedText, keywordRule.keywords);
    if (kwHits.length > 0) {
      triggerRule(
        'suspicious_keywords',
        `Flagged terms: ${kwHits.slice(0, 5).join(', ')}`,
        'Urgency language, messaging-app-only recruitment, or no-interview hiring promises frequently appear in fraudulent listings.',
      );
    }
  }

  // Rule 8: Unclear job responsibilities
  const unclearRule = activeRules.get('unclear_responsibilities');
  if (unclearRule?.isEnabled) {
    const roleTermsFound = findMatchingKeywords(job.jobDescription, unclearRule.keywords);
    if (wordCount < 30 || roleTermsFound.length < 2) {
      const reason =
        wordCount < 30
          ? `Description has only ${wordCount} words (below 30-word verification threshold)`
          : `Description lacks clear role duties or qualification terms`;
      triggerRule(
        'unclear_responsibilities',
        reason,
        'Vague advertisements with minimal duties or requirements are commonly used in mass-targeting recruitment scams.',
      );
    } else {
      positiveIndicators.push({
        title: 'Detailed Job Description',
        detail: `Contains ${wordCount} words with concrete responsibility and qualification terms.`,
      });
    }
  }

  // Rule 9: No experience required with unusually high salary
  const highPayNoExpRule = activeRules.get('high_pay_no_experience');
  if (highPayNoExpRule?.isEnabled) {
    const expText = `${job.experienceRequired} ${job.jobDescription}`.toLowerCase();
    const noExpHit = highPayNoExpRule.keywords.find((kw) => expText.includes(kw.toLowerCase()));
    const annualized = parsedSalary.annualizedMaxUsdEquivalent;
    const isHighForEntry = annualized !== null && annualized >= 90_000;
    const isHighInrEntry =
      parsedSalary.currency === 'INR' &&
      annualized !== null &&
      annualized >= 18_000; // ~₹15 LPA+ for zero experience

    if (noExpHit && (isHighForEntry || isHighInrEntry)) {
      triggerRule(
        'high_pay_no_experience',
        `Entry-level/zero-experience marker ("${noExpHit}") paired with high pay ("${job.salaryRange}")`,
        'Offers promising high executive or senior-level pay with no prior experience warrant careful independent verification.',
      );
    }
  }

  // Rule 10: Unverified application link
  const applyRule = activeRules.get('unverified_application_link');
  if (applyRule?.isEnabled) {
    if (!job.applicationLink) {
      triggerRule(
        'unverified_application_link',
        'No official application link was included.',
        'Missing application portals prevent verifying where personal details and resumes are submitted.',
        'low',
      );
    } else if (!applyUrl) {
      triggerRule(
        'unverified_application_link',
        `Invalid application link format: "${job.applicationLink}"`,
        'The application URL could not be validated as a safe HTTP or HTTPS address.',
        'high',
      );
    } else {
      const lowerFullLink = job.applicationLink.toLowerCase();
      const suspiciousLinkHit = applyRule.keywords.find((kw) =>
        lowerFullLink.includes(kw.toLowerCase()),
      );
      const isIpHost = /^(\d{1,3}\.){3}\d{1,3}$/.test(applyUrl.hostname);
      const isHttpOnly = applyUrl.protocol === 'http:';

      if (suspiciousLinkHit) {
        triggerRule(
          'unverified_application_link',
          `Application link uses unverified service or shortener ("${suspiciousLinkHit}")`,
          'Shortened URLs, public form links, and chat apps can obscure the true destination or expose personal information.',
        );
      } else if (isIpHost || isHttpOnly) {
        triggerRule(
          'unverified_application_link',
          isIpHost
            ? `Application link points directly to a raw IP address (${applyUrl.hostname})`
            : 'Application link uses unencrypted HTTP instead of HTTPS',
          'Official recruitment portals use encrypted HTTPS connections hosted on named domains.',
          'high',
        );
      } else {
        positiveIndicators.push({
          title: 'HTTPS Application Portal',
          detail: `Application link uses encrypted HTTPS (${applyUrl.hostname}).`,
        });
      }
    }
  }

  // Calculate capped weighted score (0–100)
  const rawTotal = warningSigns.reduce((sum, item) => sum + item.points, 0);
  const riskScore = Math.min(100, Math.max(0, rawTotal));

  let riskLevel: DetectionAnalysisOutput['riskLevel'];
  let classificationMessage: string;

  if (riskScore <= 20) {
    riskLevel = 'Low Risk';
    classificationMessage = 'Low Risk – No major warning signs detected.';
  } else if (riskScore <= 50) {
    riskLevel = 'Medium Risk';
    classificationMessage = 'Medium Risk – Further verification recommended.';
  } else {
    riskLevel = 'High Risk';
    classificationMessage = 'High Risk – Multiple suspicious indicators detected.';
  }

  // Contextual safety precautions
  safetyPrecautions.push(
    'Never pay registration, training, security deposit, or onboarding fees to secure an interview or offer.',
  );
  if (warningSigns.some((w) => w.ruleKey === 'suspicious_email_domain')) {
    safetyPrecautions.push(
      'Cross-check the recruiter’s identity on the company’s official website or verified LinkedIn page before replying.',
    );
  }
  if (warningSigns.some((w) => w.ruleKey === 'unverified_application_link' || w.ruleKey === 'no_company_website')) {
    safetyPrecautions.push(
      'Avoid entering government IDs, bank account numbers, or passwords into unverified external forms or shortened links.',
    );
  }
  if (warningSigns.some((w) => w.ruleKey === 'registration_fee' || w.ruleKey === 'advance_payment')) {
    safetyPrecautions.push(
      'Stop communication immediately if asked to transfer money, purchase equipment via checks, or send cryptocurrency.',
    );
  }
  if (duplicateMeta.isDuplicate) {
    safetyPrecautions.push(
      'This listing matches a previously analyzed advertisement. Check whether the same role is being reposted repeatedly.',
    );
  }
  safetyPrecautions.push(
    'Verify the company registration, physical office address, and independent employee reviews prior to accepting an offer.',
  );

  return {
    riskScore,
    riskLevel,
    classificationMessage,
    warningSigns: warningSigns.sort((a, b) => b.points - a.points),
    positiveIndicators,
    safetyPrecautions: Array.from(new Set(safetyPrecautions)),
    validationSummary: {
      isDuplicate: duplicateMeta.isDuplicate,
      duplicateJobId: duplicateMeta.duplicateJobId ?? null,
      emailValid: isValidEmail(job.recruiterEmail),
      websiteValid: Boolean(websiteUrl),
      applyLinkValid: Boolean(applyUrl),
      salaryParsed: parsedSalary.parsed,
      salaryRangeInvalid: parsedSalary.invalidRange,
      descriptionWordCount: wordCount,
      missingFields,
    },
    disclaimer: RISK_DISCLAIMER,
  };
}
