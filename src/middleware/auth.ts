import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { admins, users } from '../db/schema.ts';
import { getPasswordVersion, verifySessionToken } from '../lib/auth-session.ts';

export interface AuthRequest extends Request {
  dbUser?: {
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
  };
}

// Primary workspace owner email for initial one-time admin password setup
export const INITIAL_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'thejaak1157@gmail.com').toLowerCase();

export async function buildUserProfileDTO(record: typeof users.$inferSelect) {
  const adminRow = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.userId, record.id))
    .limit(1);

  const isAdmin = Boolean(adminRow[0]) || record.role === 'admin';

  return {
    id: record.id,
    uid: record.uid,
    email: record.email,
    fullName: record.fullName,
    headline: record.headline,
    location: record.location,
    phone: record.phone,
    role: isAdmin ? 'admin' : record.role,
    isActive: record.isActive,
    isAdmin,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    const record = rows[0];
    if (!record || record.uid !== payload.sub) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    if (getPasswordVersion(record.passwordHash) !== payload.pwv) {
      res.status(401).json({ error: 'Your password was changed. Please sign in again.' });
      return;
    }

    if (!record.isActive) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }

    req.dbUser = await buildUserProfileDTO(record);
    next();
  } catch (error) {
    console.error('Failed to verify authenticated user:', error);
    res.status(500).json({ error: 'Unable to verify account right now. Please try again shortly.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.dbUser || !req.dbUser.isAdmin) {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  next();
};
