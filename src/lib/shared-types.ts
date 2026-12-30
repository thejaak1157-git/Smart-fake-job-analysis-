import type { PositiveIndicator, ValidationSummary, WarningSign } from '../db/schema.ts';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  headline: string;
  location: string;
  phone: string;
  role: string;
  isActive: boolean;
  isAdmin: boolean;
  createdAt?: string;
}

export interface JobWithResult {
  id: number;
  userId: number;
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
  isFlagged: boolean;
  moderationStatus: string;
  createdAt: string;
  submitterEmail?: string;
  submitterName?: string;
  isSaved?: boolean;
  riskScore: number;
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  classificationMessage: string;
  warningSigns: WarningSign[];
  positiveIndicators: PositiveIndicator[];
  safetyPrecautions: string[];
  validationSummary: ValidationSummary;
  disclaimer: string;
  analyzedAt: string;
}

export interface DetectionRuleDTO {
  id: number;
  ruleKey: string;
  name: string;
  category: string;
  description: string;
  weight: number;
  keywords: string[];
  isEnabled: boolean;
  updatedAt: string;
}

export interface ActivityLogDTO {
  id: number;
  userId: number | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string;
  createdAt: string;
}

export interface ApplicationHistoryDTO {
  id: number;
  jobId: number;
  companyName: string;
  jobTitle: string;
  applicationLink: string;
  riskLevelAtClick: string;
  warningAcknowledged: boolean;
  status: string;
  appliedAt: string;
}
