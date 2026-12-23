import type { Request } from 'express';
import { getSession } from '@auth/express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { authConfig } from '../auth.js';

const LOCAL_OWNER_EMAIL = process.env.LOCAL_OWNER_EMAIL || 'local@logit.app';
const LOCAL_OWNER_NAME = process.env.LOCAL_OWNER_NAME || 'Local Workspace';

let cachedLocalUserId: string | null = null;

export class DatabaseUnavailableError extends Error {
  constructor(message = 'PostgreSQL database is unreachable. Running in local-first mode.') {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export function isDatabaseConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; cause?: { code?: string } };
  const code = e.code || e.cause?.code || '';
  const msg = (e.message || '').toLowerCase();
  return (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === '28P01' ||
    code === '3D000' ||
    code === '42P01' ||
    msg.includes('connect econnrefused') ||
    msg.includes('connection terminated') ||
    msg.includes('does not exist')
  );
}

export class UnauthorizedSessionError extends Error {
  constructor(message = 'Authentication required. Please sign in to access your workspace.') {
    super(message);
    this.name = 'UnauthorizedSessionError';
  }
}

/**
 * Safely inspects the Auth.js session and returns the user UUID or null.
 * Never throws and never creates a fallback user.
 */
export async function optionalSessionUserId(req: Request): Promise<string | null> {
  if (authConfig.providers.length === 0) {
    return null;
  }
  try {
    const session = await getSession(req, authConfig as any);
    const sessionUserId = (session?.user as { id?: string } | undefined)?.id;
    return sessionUserId || null;
  } catch {
    return null;
  }
}

/**
 * Resolves the active user's UUID from Auth.js session.
 * - In production: strictly requires a valid Auth.js session (throws 401 otherwise).
 * - In local development/test: falls back to a deterministic local workspace user.
 */
export async function resolveActiveUserId(
  req: Request,
  _options?: { requireSessionInProd?: boolean }
): Promise<string> {
  const sessionUserId = await optionalSessionUserId(req);
  if (sessionUserId) {
    return sessionUserId;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new UnauthorizedSessionError();
  }

  // Local development / test fallback only
  if (cachedLocalUserId) {
    return cachedLocalUserId;
  }

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, LOCAL_OWNER_EMAIL))
      .limit(1);

    if (existing.length > 0) {
      cachedLocalUserId = existing[0].id;
      return cachedLocalUserId;
    }

    const inserted = await db
      .insert(users)
      .values({
        email: LOCAL_OWNER_EMAIL,
        name: LOCAL_OWNER_NAME,
      })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });

    if (inserted.length > 0) {
      cachedLocalUserId = inserted[0].id;
      return cachedLocalUserId;
    }

    const retry = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, LOCAL_OWNER_EMAIL))
      .limit(1);

    if (retry.length > 0) {
      cachedLocalUserId = retry[0].id;
      return cachedLocalUserId;
    }

    throw new DatabaseUnavailableError('Unable to initialize local workspace user.');
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) throw err;
    if (isDatabaseConnectionError(err)) {
      throw new DatabaseUnavailableError();
    }
    throw err;
  }
}
