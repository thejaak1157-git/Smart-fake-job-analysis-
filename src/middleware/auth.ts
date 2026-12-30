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

export async function syncAuthenticatedUser(decoded: DecodedIdToken) {
  const email = (decoded.email ?? '').trim().toLowerCase();
  const defaultName =
    (decoded.name && decoded.name.trim()) || (email ? email.split('@')[0] : 'Job Seeker');
  const shouldBootstrapAdmin = email !== '' && email === INITIAL_ADMIN_EMAIL;

  try {
    const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);

    let record = existing[0];
    if (!record) {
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
    console.error('Database user synchronization failed:', error);
    throw new Error('Unable to load user account right now.', { cause: error });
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

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const dbUser = await syncAuthenticatedUser(decoded);
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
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
