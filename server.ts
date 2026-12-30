import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { and, count, desc, eq, ne, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  activityLogs,
  admins,
  applicationHistory,
  detectionResults,
  detectionRules,
  jobAdvertisements,
  savedJobs,
  users,
} from './src/db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { DEFAULT_DETECTION_RULES } from './src/lib/default-rules.ts';
import {
  cleanText,
  parseSafeHttpUrl,
  runRuleBasedDetection,
  validateAndNormalizeJobInput,
} from './src/lib/detection-engine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env['PORT'] || 3000);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Lazy-seed the 10 deterministic detection rules only when requested (never on server boot)
async function ensureDefaultRules() {
  try {
    const existing = await db.select({ ruleKey: detectionRules.ruleKey }).from(detectionRules);
    if (existing.length > 0) {
      return;
    }
    for (const rule of DEFAULT_DETECTION_RULES) {
      await db
        .insert(detectionRules)
        .values({
          ruleKey: rule.ruleKey,
          name: rule.name,
          category: rule.category,
          description: rule.description,
          weight: rule.weight,
          keywords: rule.keywords,
          isEnabled: rule.isEnabled,
        })
        .onConflictDoNothing();
    }
  } catch (error) {
    console.error('Failed to ensure default detection rules:', error);
    throw new Error('Unable to initialize detection rules.', { cause: error });
  }
}

async function logActivity(params: {
  userId: number | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: number | null;
  details?: string;
}) {
  try {
    await db.insert(activityLogs).values({
      userId: params.userId,
      actorEmail: params.actorEmail,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      details: params.details ?? '',
    });
  } catch (error) {
    console.error('Activity log insert failed:', error);
  }
}

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// ---------- PUBLIC ROUTES (NO PII) ----------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.get('/api/public/summary', async (_req: Request, res: Response) => {
  try {
    await ensureDefaultRules();
    const rules = await db
      .select({
        id: detectionRules.id,
        ruleKey: detectionRules.ruleKey,
        name: detectionRules.name,
        category: detectionRules.category,
        description: detectionRules.description,
        weight: detectionRules.weight,
        isEnabled: detectionRules.isEnabled,
      })
      .from(detectionRules)
      .orderBy(desc(detectionRules.weight));

    const [{ totalAnalyzed }] = await db
      .select({ totalAnalyzed: count() })
      .from(jobAdvertisements);

    res.json({
      activeRuleCount: rules.filter((r) => r.isEnabled).length,
      totalAnalyzed: Number(totalAnalyzed ?? 0),
      rules,
    });
  } catch (error) {
    console.error('Public summary query failed:', error);
    res.status(500).json({ error: 'Unable to load detection overview right now.' });
  }
});

// ---------- AUTH & PROFILE ROUTES ----------

app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    res.json({ user: req.dbUser });
  } catch (error) {
    console.error('Failed to fetch current user:', error);
    res.status(500).json({ error: 'Unable to fetch user profile.' });
  }
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const fullName = cleanText(req.body?.fullName);
    const headline = cleanText(req.body?.headline);
    const location = cleanText(req.body?.location);
    const phone = cleanText(req.body?.phone);

    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
      return;
    }
    if (phone && !/^[0-9+\-() ]{6,24}$/.test(phone)) {
      res.status(400).json({ error: 'Please provide a valid phone number format.' });
      return;
    }

    const updated = await db
      .update(users)
      .set({
        fullName,
        headline: headline.slice(0, 140),
        location: location.slice(0, 120),
        phone: phone.slice(0, 24),
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Profile updated',
      entityType: 'user',
      entityId: req.dbUser!.id,
      details: `Updated profile details for ${fullName}`,
    });

    res.json({
      user: {
        ...req.dbUser!,
        fullName: updated[0].fullName,
        headline: updated[0].headline,
        location: updated[0].location,
        phone: updated[0].phone,
      },
    });
  } catch (error) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: 'Unable to update your profile.' });
  }
});

// ---------- USER DASHBOARD ----------

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.dbUser!.id;

    const userJobs = await db
      .select({
        id: jobAdvertisements.id,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        jobLocation: jobAdvertisements.jobLocation,
        salaryRange: jobAdvertisements.salaryRange,
        createdAt: jobAdvertisements.createdAt,
        riskScore: detectionResults.riskScore,
        riskLevel: detectionResults.riskLevel,
        classificationMessage: detectionResults.classificationMessage,
      })
      .from(jobAdvertisements)
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .where(eq(jobAdvertisements.userId, uid))
      .orderBy(desc(jobAdvertisements.createdAt));

    const total = userJobs.length;
    const lowRisk = userJobs.filter((j) => j.riskLevel === 'Low Risk').length;
    const mediumRisk = userJobs.filter((j) => j.riskLevel === 'Medium Risk').length;
    const highRisk = userJobs.filter((j) => j.riskLevel === 'High Risk').length;

    const [{ savedCount }] = await db
      .select({ savedCount: count() })
      .from(savedJobs)
      .where(eq(savedJobs.userId, uid));

    const [{ applicationCount }] = await db
      .select({ applicationCount: count() })
      .from(applicationHistory)
      .where(eq(applicationHistory.userId, uid));

    const recentActivity = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.userId, uid))
      .orderBy(desc(activityLogs.createdAt))
      .limit(8);

    res.json({
      stats: {
        totalAnalyzed: total,
        lowRisk,
        mediumRisk,
        highRisk,
        savedJobs: Number(savedCount ?? 0),
        applications: Number(applicationCount ?? 0),
      },
      recentJobs: userJobs.slice(0, 6),
      recentActivity,
    });
  } catch (error) {
    console.error('Failed to load user dashboard:', error);
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

// ---------- JOBS SUBMISSION, ANALYSIS & HISTORY ----------

app.post('/api/jobs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDefaultRules();

    const validation = validateAndNormalizeJobInput({
      companyName: req.body?.companyName,
      jobTitle: req.body?.jobTitle,
      jobLocation: req.body?.jobLocation,
      salaryRange: req.body?.salaryRange,
      experienceRequired: req.body?.experienceRequired,
      employmentType: req.body?.employmentType,
      jobDescription: req.body?.jobDescription,
      recruiterEmail: req.body?.recruiterEmail,
      companyWebsite: req.body?.companyWebsite,
      applicationLink: req.body?.applicationLink,
    });

    if (!validation.valid || !validation.normalized) {
      res.status(400).json({
        error: 'Please correct the highlighted fields before analyzing.',
        fieldErrors: validation.errors,
      });
      return;
    }

    const normalized = validation.normalized;

    // Duplicate detection against existing records
    const duplicateRows = await db
      .select({ id: jobAdvertisements.id })
      .from(jobAdvertisements)
      .where(eq(jobAdvertisements.normalizedHash, normalized.normalizedHash))
      .orderBy(desc(jobAdvertisements.createdAt))
      .limit(1);

    const isDuplicate = duplicateRows.length > 0;
    const duplicateJobId = duplicateRows[0]?.id ?? null;

    // Load active rules dynamically from PostgreSQL
    const activeRules = await db.select().from(detectionRules);

    const analysis = runRuleBasedDetection(normalized, activeRules, {
      isDuplicate,
      duplicateJobId,
    });

    const isFlagged = analysis.riskLevel === 'High Risk';

    const insertedJobs = await db
      .insert(jobAdvertisements)
      .values({
        userId: req.dbUser!.id,
        companyName: normalized.companyName,
        jobTitle: normalized.jobTitle,
        jobLocation: normalized.jobLocation,
        salaryRange: normalized.salaryRange,
        salaryMin: normalized.salaryMin,
        salaryMax: normalized.salaryMax,
        experienceRequired: normalized.experienceRequired,
        employmentType: normalized.employmentType,
        jobDescription: normalized.jobDescription,
        recruiterEmail: normalized.recruiterEmail,
        companyWebsite: normalized.companyWebsite,
        applicationLink: normalized.applicationLink,
        normalizedHash: normalized.normalizedHash,
        isFlagged,
        moderationStatus: isFlagged ? 'flagged' : 'active',
      })
      .returning();

    const createdJob = insertedJobs[0];

    const insertedResults = await db
      .insert(detectionResults)
      .values({
        jobId: createdJob.id,
        riskScore: analysis.riskScore,
        riskLevel: analysis.riskLevel,
        classificationMessage: analysis.classificationMessage,
        warningSigns: analysis.warningSigns,
        positiveIndicators: analysis.positiveIndicators,
        safetyPrecautions: analysis.safetyPrecautions,
        validationSummary: analysis.validationSummary,
        disclaimer: analysis.disclaimer,
      })
      .returning();

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: `Analyzed job (${analysis.riskLevel})`,
      entityType: 'job',
      entityId: createdJob.id,
      details: `${createdJob.jobTitle} at ${createdJob.companyName} — score ${analysis.riskScore}/100`,
    });

    res.status(201).json({
      job: {
        ...createdJob,
        isSaved: false,
        ...insertedResults[0],
      },
    });
  } catch (error) {
    console.error('Job submission and analysis failed:', error);
    res.status(500).json({ error: 'Unable to analyze this job advertisement right now.' });
  }
});

app.get('/api/jobs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.dbUser!.id;
    const riskFilter = cleanText(req.query['risk']);
    const searchFilter = cleanText(req.query['q']).toLowerCase();

    const rows = await db
      .select({
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        jobLocation: jobAdvertisements.jobLocation,
        salaryRange: jobAdvertisements.salaryRange,
        salaryMin: jobAdvertisements.salaryMin,
        salaryMax: jobAdvertisements.salaryMax,
        experienceRequired: jobAdvertisements.experienceRequired,
        employmentType: jobAdvertisements.employmentType,
        jobDescription: jobAdvertisements.jobDescription,
        recruiterEmail: jobAdvertisements.recruiterEmail,
        companyWebsite: jobAdvertisements.companyWebsite,
        applicationLink: jobAdvertisements.applicationLink,
        isFlagged: jobAdvertisements.isFlagged,
        moderationStatus: jobAdvertisements.moderationStatus,
        createdAt: jobAdvertisements.createdAt,
        riskScore: detectionResults.riskScore,
        riskLevel: detectionResults.riskLevel,
        classificationMessage: detectionResults.classificationMessage,
        warningSigns: detectionResults.warningSigns,
        positiveIndicators: detectionResults.positiveIndicators,
        safetyPrecautions: detectionResults.safetyPrecautions,
        validationSummary: detectionResults.validationSummary,
        disclaimer: detectionResults.disclaimer,
        analyzedAt: detectionResults.analyzedAt,
      })
      .from(jobAdvertisements)
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .where(eq(jobAdvertisements.userId, uid))
      .orderBy(desc(jobAdvertisements.createdAt));

    const savedRows = await db
      .select({ jobId: savedJobs.jobId })
      .from(savedJobs)
      .where(eq(savedJobs.userId, uid));
    const savedSet = new Set(savedRows.map((s) => s.jobId));

    const filtered = rows
      .filter((row) => {
        if (riskFilter && riskFilter !== 'All' && row.riskLevel !== riskFilter) return false;
        if (searchFilter) {
          const hay = `${row.companyName} ${row.jobTitle} ${row.jobLocation} ${row.recruiterEmail}`.toLowerCase();
          if (!hay.includes(searchFilter)) return false;
        }
        return true;
      })
      .map((row) => ({ ...row, isSaved: savedSet.has(row.id) }));

    res.json({ jobs: filtered });
  } catch (error) {
    console.error('Failed to fetch job history:', error);
    res.status(500).json({ error: 'Unable to load job history.' });
  }
});

app.get('/api/jobs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['id']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    const rows = await db
      .select({
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        jobLocation: jobAdvertisements.jobLocation,
        salaryRange: jobAdvertisements.salaryRange,
        salaryMin: jobAdvertisements.salaryMin,
        salaryMax: jobAdvertisements.salaryMax,
        experienceRequired: jobAdvertisements.experienceRequired,
        employmentType: jobAdvertisements.employmentType,
        jobDescription: jobAdvertisements.jobDescription,
        recruiterEmail: jobAdvertisements.recruiterEmail,
        companyWebsite: jobAdvertisements.companyWebsite,
        applicationLink: jobAdvertisements.applicationLink,
        isFlagged: jobAdvertisements.isFlagged,
        moderationStatus: jobAdvertisements.moderationStatus,
        createdAt: jobAdvertisements.createdAt,
        riskScore: detectionResults.riskScore,
        riskLevel: detectionResults.riskLevel,
        classificationMessage: detectionResults.classificationMessage,
        warningSigns: detectionResults.warningSigns,
        positiveIndicators: detectionResults.positiveIndicators,
        safetyPrecautions: detectionResults.safetyPrecautions,
        validationSummary: detectionResults.validationSummary,
        disclaimer: detectionResults.disclaimer,
        analyzedAt: detectionResults.analyzedAt,
      })
      .from(jobAdvertisements)
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .where(eq(jobAdvertisements.id, jobId))
      .limit(1);

    const job = rows[0];
    if (!job) {
      res.status(404).json({ error: 'Job analysis record not found.' });
      return;
    }

    if (job.userId !== req.dbUser!.id && !req.dbUser!.isAdmin) {
      res.status(403).json({ error: 'You do not have permission to view this analysis.' });
      return;
    }

    const saved = await db
      .select({ id: savedJobs.id })
      .from(savedJobs)
      .where(and(eq(savedJobs.userId, req.dbUser!.id), eq(savedJobs.jobId, jobId)))
      .limit(1);

    res.json({
      job: {
        ...job,
        isSaved: Boolean(saved[0]),
      },
    });
  } catch (error) {
    console.error('Failed to load job analysis:', error);
    res.status(500).json({ error: 'Unable to load this analysis report.' });
  }
});

app.delete('/api/jobs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['id']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    const existing = await db
      .select({
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        jobTitle: jobAdvertisements.jobTitle,
        companyName: jobAdvertisements.companyName,
      })
      .from(jobAdvertisements)
      .where(eq(jobAdvertisements.id, jobId))
      .limit(1);

    if (!existing[0]) {
      res.status(404).json({ error: 'Job record not found.' });
      return;
    }

    if (existing[0].userId !== req.dbUser!.id && !req.dbUser!.isAdmin) {
      res.status(403).json({ error: 'You cannot delete another user’s record.' });
      return;
    }

    await db.delete(jobAdvertisements).where(eq(jobAdvertisements.id, jobId));

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Deleted job submission',
      entityType: 'job',
      entityId: jobId,
      details: `${existing[0].jobTitle} at ${existing[0].companyName}`,
    });

    res.json({ deleted: true });
  } catch (error) {
    console.error('Failed to delete job:', error);
    res.status(500).json({ error: 'Unable to delete job record.' });
  }
});

// ---------- SAVED JOBS ----------

app.get('/api/saved-jobs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        savedId: savedJobs.id,
        savedAt: savedJobs.createdAt,
        notes: savedJobs.notes,
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        jobLocation: jobAdvertisements.jobLocation,
        salaryRange: jobAdvertisements.salaryRange,
        salaryMin: jobAdvertisements.salaryMin,
        salaryMax: jobAdvertisements.salaryMax,
        experienceRequired: jobAdvertisements.experienceRequired,
        employmentType: jobAdvertisements.employmentType,
        jobDescription: jobAdvertisements.jobDescription,
        recruiterEmail: jobAdvertisements.recruiterEmail,
        companyWebsite: jobAdvertisements.companyWebsite,
        applicationLink: jobAdvertisements.applicationLink,
        isFlagged: jobAdvertisements.isFlagged,
        moderationStatus: jobAdvertisements.moderationStatus,
        createdAt: jobAdvertisements.createdAt,
        riskScore: detectionResults.riskScore,
        riskLevel: detectionResults.riskLevel,
        classificationMessage: detectionResults.classificationMessage,
        warningSigns: detectionResults.warningSigns,
        positiveIndicators: detectionResults.positiveIndicators,
        safetyPrecautions: detectionResults.safetyPrecautions,
        validationSummary: detectionResults.validationSummary,
        disclaimer: detectionResults.disclaimer,
        analyzedAt: detectionResults.analyzedAt,
      })
      .from(savedJobs)
      .innerJoin(jobAdvertisements, eq(savedJobs.jobId, jobAdvertisements.id))
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .where(eq(savedJobs.userId, req.dbUser!.id))
      .orderBy(desc(savedJobs.createdAt));

    res.json({
      savedJobs: rows.map((r) => ({ ...r, isSaved: true })),
    });
  } catch (error) {
    console.error('Failed to load saved jobs:', error);
    res.status(500).json({ error: 'Unable to load saved jobs.' });
  }
});

app.post('/api/saved-jobs/:jobId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['jobId']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    const job = await db
      .select({
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        jobTitle: jobAdvertisements.jobTitle,
        companyName: jobAdvertisements.companyName,
      })
      .from(jobAdvertisements)
      .where(eq(jobAdvertisements.id, jobId))
      .limit(1);

    if (!job[0]) {
      res.status(404).json({ error: 'Job advertisement not found.' });
      return;
    }

    if (job[0].userId !== req.dbUser!.id && !req.dbUser!.isAdmin) {
      res.status(403).json({ error: 'You cannot save a job outside your account.' });
      return;
    }

    const notes = cleanText(req.body?.notes).slice(0, 300);

    await db
      .insert(savedJobs)
      .values({
        userId: req.dbUser!.id,
        jobId,
        notes,
      })
      .onConflictDoUpdate({
        target: [savedJobs.userId, savedJobs.jobId],
        set: { notes },
      });

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Saved job',
      entityType: 'saved_job',
      entityId: jobId,
      details: `${job[0].jobTitle} at ${job[0].companyName}`,
    });

    res.status(201).json({ saved: true });
  } catch (error) {
    console.error('Failed to save job:', error);
    res.status(500).json({ error: 'Unable to save this job.' });
  }
});

app.delete('/api/saved-jobs/:jobId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['jobId']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    await db
      .delete(savedJobs)
      .where(and(eq(savedJobs.userId, req.dbUser!.id), eq(savedJobs.jobId, jobId)));

    res.json({ saved: false });
  } catch (error) {
    console.error('Failed to remove saved job:', error);
    res.status(500).json({ error: 'Unable to remove saved job.' });
  }
});

// ---------- APPLICATION HISTORY ----------

app.get('/api/applications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: applicationHistory.id,
        jobId: applicationHistory.jobId,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        applicationLink: applicationHistory.applicationLink,
        riskLevelAtClick: applicationHistory.riskLevelAtClick,
        warningAcknowledged: applicationHistory.warningAcknowledged,
        status: applicationHistory.status,
        appliedAt: applicationHistory.appliedAt,
      })
      .from(applicationHistory)
      .innerJoin(jobAdvertisements, eq(applicationHistory.jobId, jobAdvertisements.id))
      .where(eq(applicationHistory.userId, req.dbUser!.id))
      .orderBy(desc(applicationHistory.appliedAt));

    res.json({ applications: rows });
  } catch (error) {
    console.error('Failed to load application history:', error);
    res.status(500).json({ error: 'Unable to load application history.' });
  }
});

app.post('/api/applications/:jobId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['jobId']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    const rows = await db
      .select({
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        applicationLink: jobAdvertisements.applicationLink,
        riskLevel: detectionResults.riskLevel,
      })
      .from(jobAdvertisements)
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .where(eq(jobAdvertisements.id, jobId))
      .limit(1);

    const job = rows[0];
    if (!job) {
      res.status(404).json({ error: 'Job advertisement not found.' });
      return;
    }
    if (job.userId !== req.dbUser!.id && !req.dbUser!.isAdmin) {
      res.status(403).json({ error: 'You cannot record an application for this job.' });
      return;
    }

    const safeUrl = parseSafeHttpUrl(job.applicationLink);
    if (!safeUrl) {
      res.status(400).json({ error: 'This job does not contain a safe http/https application URL.' });
      return;
    }

    const warningAcknowledged = Boolean(req.body?.warningAcknowledged);
    if (job.riskLevel !== 'Low Risk' && !warningAcknowledged) {
      res.status(400).json({
        error: 'Please acknowledge the safety warning before opening this external application link.',
      });
      return;
    }

    const inserted = await db
      .insert(applicationHistory)
      .values({
        userId: req.dbUser!.id,
        jobId,
        applicationLink: safeUrl.toString(),
        riskLevelAtClick: job.riskLevel,
        warningAcknowledged,
        status: 'opened_link',
      })
      .returning();

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Opened application link',
      entityType: 'application',
      entityId: jobId,
      details: `${job.jobTitle} (${job.riskLevel}) — warning acknowledged: ${warningAcknowledged ? 'yes' : 'no'}`,
    });

    res.status(201).json({ application: inserted[0], verifiedUrl: safeUrl.toString() });
  } catch (error) {
    console.error('Failed to record application link open:', error);
    res.status(500).json({ error: 'Unable to record application action.' });
  }
});

// ---------- ADMIN ROUTES (RBAC PROTECTED) ----------

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureDefaultRules();

    const [{ totalUsers }] = await db.select({ totalUsers: count() }).from(users);
    const [{ totalJobs }] = await db.select({ totalJobs: count() }).from(jobAdvertisements);
    const [{ totalRules }] = await db.select({ totalRules: count() }).from(detectionRules);
    const [{ activeRules }] = await db
      .select({ activeRules: count() })
      .from(detectionRules)
      .where(eq(detectionRules.isEnabled, true));

    const riskBreakdown = await db
      .select({
        riskLevel: detectionResults.riskLevel,
        total: count(),
      })
      .from(detectionResults)
      .groupBy(detectionResults.riskLevel);

    const breakdownMap: Record<string, number> = {
      'Low Risk': 0,
      'Medium Risk': 0,
      'High Risk': 0,
    };
    for (const row of riskBreakdown) {
      breakdownMap[row.riskLevel] = Number(row.total ?? 0);
    }

    const recentLogs = await db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(15);

    const flaggedJobs = await db
      .select({
        id: jobAdvertisements.id,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        recruiterEmail: jobAdvertisements.recruiterEmail,
        isFlagged: jobAdvertisements.isFlagged,
        moderationStatus: jobAdvertisements.moderationStatus,
        createdAt: jobAdvertisements.createdAt,
        riskScore: detectionResults.riskScore,
        riskLevel: detectionResults.riskLevel,
        submitterEmail: users.email,
      })
      .from(jobAdvertisements)
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .innerJoin(users, eq(users.id, jobAdvertisements.userId))
      .where(eq(detectionResults.riskLevel, 'High Risk'))
      .orderBy(desc(detectionResults.riskScore), desc(jobAdvertisements.createdAt))
      .limit(8);

    res.json({
      stats: {
        totalUsers: Number(totalUsers ?? 0),
        totalJobs: Number(totalJobs ?? 0),
        lowRisk: breakdownMap['Low Risk'],
        mediumRisk: breakdownMap['Medium Risk'],
        highRisk: breakdownMap['High Risk'],
        totalRules: Number(totalRules ?? 0),
        activeRules: Number(activeRules ?? 0),
      },
      flaggedJobs,
      recentLogs,
    });
  } catch (error) {
    console.error('Failed to load admin overview:', error);
    res.status(500).json({ error: 'Unable to load admin dashboard statistics.' });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        headline: users.headline,
        location: users.location,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
        jobCount: sql<number>`count(${jobAdvertisements.id})::int`,
      })
      .from(users)
      .leftJoin(jobAdvertisements, eq(jobAdvertisements.userId, users.id))
      .groupBy(users.id)
      .orderBy(desc(users.createdAt));

    res.json({ users: rows });
  } catch (error) {
    console.error('Failed to fetch users for admin:', error);
    res.status(500).json({ error: 'Unable to load user directory.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const targetId = parsePositiveInt(req.params['id']);
    if (!targetId) {
      res.status(400).json({ error: 'Invalid user identifier.' });
      return;
    }

    const existing = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (targetId === req.dbUser!.id && req.body?.isActive === false) {
      res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
      return;
    }

    const nextActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : existing[0].isActive;
    const nextRole =
      req.body?.role === 'admin' || req.body?.role === 'user' ? req.body.role : existing[0].role;

    const updated = await db
      .update(users)
      .set({ isActive: nextActive, role: nextRole, updatedAt: new Date() })
      .where(eq(users.id, targetId))
      .returning();

    if (nextRole === 'admin') {
      await db
        .insert(admins)
        .values({
          userId: updated[0].id,
          uid: updated[0].uid,
          email: updated[0].email,
          adminLevel: 'admin',
          permissions: 'manage',
        })
        .onConflictDoNothing();
    } else if (targetId !== req.dbUser!.id) {
      await db.delete(admins).where(and(eq(admins.userId, targetId), ne(admins.adminLevel, 'super_admin')));
    }

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Updated user account',
      entityType: 'user',
      entityId: targetId,
      details: `${updated[0].email} — role: ${nextRole}, active: ${nextActive}`,
    });

    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Failed to update user:', error);
    res.status(500).json({ error: 'Unable to update user record.' });
  }
});

app.get('/api/admin/jobs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const riskFilter = cleanText(req.query['risk']);
    const searchFilter = cleanText(req.query['q']).toLowerCase();

    const rows = await db
      .select({
        id: jobAdvertisements.id,
        userId: jobAdvertisements.userId,
        companyName: jobAdvertisements.companyName,
        jobTitle: jobAdvertisements.jobTitle,
        jobLocation: jobAdvertisements.jobLocation,
        salaryRange: jobAdvertisements.salaryRange,
        recruiterEmail: jobAdvertisements.recruiterEmail,
        isFlagged: jobAdvertisements.isFlagged,
        moderationStatus: jobAdvertisements.moderationStatus,
        createdAt: jobAdvertisements.createdAt,
        riskScore: detectionResults.riskScore,
        riskLevel: detectionResults.riskLevel,
        classificationMessage: detectionResults.classificationMessage,
        submitterEmail: users.email,
        submitterName: users.fullName,
      })
      .from(jobAdvertisements)
      .innerJoin(detectionResults, eq(detectionResults.jobId, jobAdvertisements.id))
      .innerJoin(users, eq(users.id, jobAdvertisements.userId))
      .orderBy(desc(jobAdvertisements.createdAt));

    const filtered = rows.filter((row) => {
      if (riskFilter && riskFilter !== 'All' && row.riskLevel !== riskFilter) return false;
      if (searchFilter) {
        const hay = `${row.companyName} ${row.jobTitle} ${row.recruiterEmail} ${row.submitterEmail}`.toLowerCase();
        if (!hay.includes(searchFilter)) return false;
      }
      return true;
    });

    res.json({ jobs: filtered });
  } catch (error) {
    console.error('Failed to fetch admin jobs:', error);
    res.status(500).json({ error: 'Unable to load submitted job advertisements.' });
  }
});

app.patch('/api/admin/jobs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['id']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    const allowedStatuses = new Set(['active', 'flagged', 'reviewed']);
    const moderationStatus = cleanText(req.body?.moderationStatus);
    const isFlagged =
      typeof req.body?.isFlagged === 'boolean' ? req.body.isFlagged : moderationStatus === 'flagged';

    const existing = await db
      .select()
      .from(jobAdvertisements)
      .where(eq(jobAdvertisements.id, jobId))
      .limit(1);

    if (!existing[0]) {
      res.status(404).json({ error: 'Job advertisement not found.' });
      return;
    }

    const nextStatus = allowedStatuses.has(moderationStatus)
      ? moderationStatus
      : isFlagged
        ? 'flagged'
        : 'reviewed';

    const updated = await db
      .update(jobAdvertisements)
      .set({ isFlagged, moderationStatus: nextStatus, updatedAt: new Date() })
      .where(eq(jobAdvertisements.id, jobId))
      .returning();

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: `Marked job as ${nextStatus}`,
      entityType: 'job',
      entityId: jobId,
      details: `${existing[0].jobTitle} at ${existing[0].companyName}`,
    });

    res.json({ job: updated[0] });
  } catch (error) {
    console.error('Failed to update job moderation:', error);
    res.status(500).json({ error: 'Unable to update job status.' });
  }
});

app.delete('/api/admin/jobs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const jobId = parsePositiveInt(req.params['id']);
    if (!jobId) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }

    const existing = await db
      .select({ id: jobAdvertisements.id, jobTitle: jobAdvertisements.jobTitle, companyName: jobAdvertisements.companyName })
      .from(jobAdvertisements)
      .where(eq(jobAdvertisements.id, jobId))
      .limit(1);

    if (!existing[0]) {
      res.status(404).json({ error: 'Job advertisement not found.' });
      return;
    }

    await db.delete(jobAdvertisements).where(eq(jobAdvertisements.id, jobId));

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Admin deleted job submission',
      entityType: 'job',
      entityId: jobId,
      details: `${existing[0].jobTitle} at ${existing[0].companyName}`,
    });

    res.json({ deleted: true });
  } catch (error) {
    console.error('Failed to delete job as admin:', error);
    res.status(500).json({ error: 'Unable to delete job submission.' });
  }
});

app.get('/api/admin/rules', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureDefaultRules();
    const rules = await db
      .select()
      .from(detectionRules)
      .orderBy(detectionRules.id);
    res.json({ rules });
  } catch (error) {
    console.error('Failed to load detection rules:', error);
    res.status(500).json({ error: 'Unable to load detection rules.' });
  }
});

app.put('/api/admin/rules/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const ruleId = parsePositiveInt(req.params['id']);
    if (!ruleId) {
      res.status(400).json({ error: 'Invalid rule identifier.' });
      return;
    }

    const existing = await db
      .select()
      .from(detectionRules)
      .where(eq(detectionRules.id, ruleId))
      .limit(1);

    if (!existing[0]) {
      res.status(404).json({ error: 'Detection rule not found.' });
      return;
    }

    const name = cleanText(req.body?.name) || existing[0].name;
    const description = cleanText(req.body?.description) || existing[0].description;
    const category = cleanText(req.body?.category) || existing[0].category;
    const weightRaw = Number(req.body?.weight);
    const weight = Number.isFinite(weightRaw)
      ? Math.min(60, Math.max(0, Math.round(weightRaw)))
      : existing[0].weight;
    const isEnabled =
      typeof req.body?.isEnabled === 'boolean' ? req.body.isEnabled : existing[0].isEnabled;

    let keywords: string[] = existing[0].keywords;
    if (Array.isArray(req.body?.keywords)) {
      const cleanedList: string[] = req.body.keywords
        .map((k: unknown) => cleanText(k).toLowerCase())
        .filter((k: string) => k.length > 0 && k.length <= 80);
      keywords = Array.from(new Set<string>(cleanedList)).slice(0, 100);
    }

    const updated = await db
      .update(detectionRules)
      .set({
        name: name.slice(0, 120),
        description: description.slice(0, 400),
        category: category.slice(0, 60),
        weight,
        keywords,
        isEnabled,
        updatedBy: req.dbUser!.id,
        updatedAt: new Date(),
      })
      .where(eq(detectionRules.id, ruleId))
      .returning();

    await logActivity({
      userId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'Updated detection rule',
      entityType: 'rule',
      entityId: ruleId,
      details: `${updated[0].name} (weight: ${updated[0].weight}, enabled: ${updated[0].isEnabled}, keywords: ${updated[0].keywords.length})`,
    });

    res.json({ rule: updated[0] });
  } catch (error) {
    console.error('Failed to update detection rule:', error);
    res.status(500).json({ error: 'Unable to update detection rule.' });
  }
});

// ---------- PROJECT DOCUMENTATION PDF DOWNLOAD ----------

const DOCS_DIR = path.resolve(__dirname, 'docs');
const ALLOWED_DOCS = {
  full: 'JobShield_Project_Documentation.pdf',
  notes: 'JobShield_SQL_DFD_Notes.pdf',
} as const;

type DocKey = keyof typeof ALLOWED_DOCS;

function resolveAllowedDoc(key: DocKey): { filename: string; docPath: string; ready: boolean; sizeBytes: number } {
  const filename = ALLOWED_DOCS[key];
  const docPath = path.resolve(DOCS_DIR, filename);
  try {
    if (!docPath.startsWith(DOCS_DIR + path.sep)) {
      return { filename, docPath, ready: false, sizeBytes: 0 };
    }
    const stat = fs.statSync(docPath);
    if (!stat.isFile() || stat.size < 1024) {
      return { filename, docPath, ready: false, sizeBytes: 0 };
    }
    const fd = fs.openSync(docPath, 'r');
    const header = Buffer.alloc(5);
    fs.readSync(fd, header, 0, 5, 0);
    fs.closeSync(fd);
    if (header.toString('ascii') !== '%PDF-') {
      return { filename, docPath, ready: false, sizeBytes: 0 };
    }
    return { filename, docPath, ready: true, sizeBytes: stat.size };
  } catch {
    return { filename, docPath, ready: false, sizeBytes: 0 };
  }
}

function sendAllowedDoc(key: DocKey, res: Response, notFoundMsg: string) {
  const { filename, docPath, ready } = resolveAllowedDoc(key);
  if (!ready) {
    res.status(404).json({ error: notFoundMsg });
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.sendFile(docPath, (err) => {
    if (err && !res.headersSent) {
      console.error(`Failed to stream PDF (${filename}):`, err);
      res.status(500).json({ error: 'Unable to download PDF documentation.' });
    }
  });
}

app.get('/api/docs/status', (_req: Request, res: Response) => {
  const { filename, ready, sizeBytes } = resolveAllowedDoc('full');
  res.json({
    available: ready,
    filename,
    sizeBytes,
  });
});

app.get('/api/docs/download', (_req: Request, res: Response) => {
  sendAllowedDoc('full', res, 'Project documentation PDF is not available yet.');
});

app.get('/api/docs/notes/status', (_req: Request, res: Response) => {
  const { filename, ready, sizeBytes } = resolveAllowedDoc('notes');
  res.json({
    available: ready,
    filename,
    sizeBytes,
  });
});

app.get('/api/docs/notes/download', (_req: Request, res: Response) => {
  sendAllowedDoc('notes', res, 'SQL & DFD short notes PDF is not available yet.');
});

// Unknown /api route fallback
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Fake Job Detection System running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
