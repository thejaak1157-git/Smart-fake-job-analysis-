import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { admins, users } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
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

// Primary workspace owner email gets initial admin role on first sign-in
const INITIAL_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'thejaak1157@gmail.com').toLowerCase();

class AuthSyncError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number, cause?: unknown) {
    super(message, { cause });
    this.statusCode = statusCode;
  }
}

export async function syncAuthenticatedUser(decoded: DecodedIdToken) {
  const email = (decoded.email ?? '').trim().toLowerCase();
  const defaultName =
    (decoded.name && decoded.name.trim()) || (email ? email.split('@')[0] : 'Job Seeker');
  const shouldBootstrapAdmin = email !== '' && email === INITIAL_ADMIN_EMAIL;

  try {
    const existingByUid = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);

    let record = existingByUid[0];

    // If a verified Google account matches an existing email under an older UID, safely re-link it.
    if (!record && email) {
      const existingByEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existingByEmail[0]) {
        if (decoded.email_verified !== true) {
          throw new AuthSyncError(
            'An account with this email already exists. Please verify your email with Google before signing in.',
            409,
          );
        }
        const relinked = await db
          .update(users)
          .set({
            uid: decoded.uid,
            updatedAt: new Date(),
          })
          .where(eq(users.id, existingByEmail[0].id))
          .returning();
        record = relinked[0];

        await db
          .update(admins)
          .set({ uid: decoded.uid })
          .where(eq(admins.userId, record.id));
      }
    }

    if (!record) {
      try {
        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email: email || `${decoded.uid}@user.local`,
            fullName: defaultName,
            role: shouldBootstrapAdmin ? 'admin' : 'user',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: {
              email: email || `${decoded.uid}@user.local`,
              updatedAt: new Date(),
            },
          })
          .returning();
        record = inserted[0];
      } catch (insertErr: unknown) {
        const pgCode =
          (insertErr as { code?: string; cause?: { code?: string } })?.code ||
          (insertErr as { cause?: { code?: string } })?.cause?.code;
        if (pgCode !== '23505') {
          throw insertErr;
        }
        const retryRows = await db
          .select()
          .from(users)
          .where(eq(users.uid, decoded.uid))
          .limit(1);
        record = retryRows[0];
        if (!record && email && decoded.email_verified === true) {
          const emailRows = await db
            .select()
            .from(users)
            .where(eq(users.email, email))
            .limit(1);
          record = emailRows[0];
        }
        if (!record) {
          throw insertErr;
        }
      }
    }

    if (shouldBootstrapAdmin && record) {
      if (record.role !== 'admin') {
        const updated = await db
          .update(users)
          .set({ role: 'admin', updatedAt: new Date() })
          .where(eq(users.id, record.id))
          .returning();
        record = updated[0];
      }
      await db
        .insert(admins)
        .values({
          userId: record.id,
          uid: record.uid,
          email: record.email,
          adminLevel: 'super_admin',
          permissions: 'all',
        })
        .onConflictDoNothing();
    }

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
  } catch (error) {
    if (error instanceof AuthSyncError) {
      throw error;
    }
    console.error('Database user synchronization failed:', error);
    throw new AuthSyncError('Unable to load user account right now. Please try again shortly.', 500, error);
  }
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

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  try {
    req.user = decoded;
    const dbUser = await syncAuthenticatedUser(decoded);
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    const statusCode = error instanceof AuthSyncError ? error.statusCode : 500;
    const message =
      error instanceof AuthSyncError
        ? error.message
        : 'Unable to load user account right now. Please try again shortly.';
    res.status(statusCode).json({ error: message });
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
