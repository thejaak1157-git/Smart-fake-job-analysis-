import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface WarningSign {
  ruleKey: string;
  title: string;
  category: string;
  points: number;
  severity: 'low' | 'medium' | 'high';
  evidence: string;
  explanation: string;
}

export interface PositiveIndicator {
  title: string;
  detail: string;
}

export interface ValidationSummary {
  isDuplicate: boolean;
  duplicateJobId?: number | null;
  emailValid: boolean;
  websiteValid: boolean;
  applyLinkValid: boolean;
  salaryParsed: boolean;
  salaryRangeInvalid: boolean;
  descriptionWordCount: number;
  missingFields: string[];
}

// 1. Registered platform users (synced from Firebase Auth)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull().default(''),
  fullName: text('full_name').notNull().default('Job Seeker'),
  headline: text('headline').notNull().default(''),
  location: text('location').notNull().default(''),
  phone: text('phone').notNull().default(''),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Administrators with role-based permissions
export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  adminLevel: text('admin_level').notNull().default('super_admin'),
  permissions: text('permissions').notNull().default('all'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. Submitted job advertisements
export const jobAdvertisements = pgTable('job_advertisements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  companyName: text('company_name').notNull(),
  jobTitle: text('job_title').notNull(),
  jobLocation: text('job_location').notNull(),
  salaryRange: text('salary_range').notNull(),
  salaryMin: integer('salary_min'),
  salaryMax: integer('salary_max'),
  experienceRequired: text('experience_required').notNull(),
  employmentType: text('employment_type').notNull(),
  jobDescription: text('job_description').notNull(),
  recruiterEmail: text('recruiter_email').notNull(),
  companyWebsite: text('company_website').notNull().default(''),
  applicationLink: text('application_link').notNull().default(''),
  normalizedHash: text('normalized_hash').notNull(),
  isFlagged: boolean('is_flagged').notNull().default(false),
  moderationStatus: text('moderation_status').notNull().default('active'), // 'active' | 'flagged' | 'reviewed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. Rule-based detection results (1-to-1 with job_advertisements)
export const detectionResults = pgTable('detection_results', {
  id: serial('id').primaryKey(),
  jobId: integer('job_id')
    .references(() => jobAdvertisements.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  riskScore: integer('risk_score').notNull(),
  riskLevel: text('risk_level').notNull(), // 'Low Risk' | 'Medium Risk' | 'High Risk'
  classificationMessage: text('classification_message').notNull(),
  warningSigns: jsonb('warning_signs').$type<WarningSign[]>().notNull().default([]),
  positiveIndicators: jsonb('positive_indicators').$type<PositiveIndicator[]>().notNull().default([]),
  safetyPrecautions: jsonb('safety_precautions').$type<string[]>().notNull().default([]),
  validationSummary: jsonb('validation_summary').$type<ValidationSummary>().notNull(),
  disclaimer: text('disclaimer').notNull(),
  analyzedAt: timestamp('analyzed_at').defaultNow().notNull(),
});

// 5. Admin-configurable detection rules & keywords
export const detectionRules = pgTable('detection_rules', {
  id: serial('id').primaryKey(),
  ruleKey: text('rule_key').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  weight: integer('weight').notNull().default(10),
  keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
  isEnabled: boolean('is_enabled').notNull().default(true),
  updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 6. User saved jobs
export const savedJobs = pgTable(
  'saved_jobs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    jobId: integer('job_id')
      .references(() => jobAdvertisements.id, { onDelete: 'cascade' })
      .notNull(),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_jobs_user_job_idx').on(table.userId, table.jobId)],
);

// 7. Job application link click history
export const applicationHistory = pgTable('application_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  jobId: integer('job_id')
    .references(() => jobAdvertisements.id, { onDelete: 'cascade' })
    .notNull(),
  applicationLink: text('application_link').notNull(),
  riskLevelAtClick: text('risk_level_at_click').notNull(),
  warningAcknowledged: boolean('warning_acknowledged').notNull().default(false),
  status: text('status').notNull().default('opened_link'),
  appliedAt: timestamp('applied_at').defaultNow().notNull(),
});

// 8. System & user activity audit logs
export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  actorEmail: text('actor_email').notNull().default(''),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: integer('entity_id'),
  details: text('details').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  adminRecord: one(admins, { fields: [users.id], references: [admins.userId] }),
  jobs: many(jobAdvertisements),
  savedJobs: many(savedJobs),
  applications: many(applicationHistory),
  logs: many(activityLogs),
}));

export const jobAdvertisementsRelations = relations(jobAdvertisements, ({ one, many }) => ({
  author: one(users, { fields: [jobAdvertisements.userId], references: [users.id] }),
  detectionResult: one(detectionResults, {
    fields: [jobAdvertisements.id],
    references: [detectionResults.jobId],
  }),
  savedBy: many(savedJobs),
  applications: many(applicationHistory),
}));
