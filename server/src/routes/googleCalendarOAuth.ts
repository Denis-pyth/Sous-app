import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { integrationConnections } from '../db/schema.js';
import {
  resolveActiveUserId,
  DatabaseUnavailableError,
  UnauthorizedSessionError,
  isDatabaseConnectionError,
} from '../middleware/userContext.js';
import { encryptToken, decryptToken } from '../utils/tokenCrypto.js';
import { signOAuthState, verifyOAuthState, getClientOrigin } from '../utils/oauthState.js';

const router = Router();

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

function getGoogleCalendarOAuthConfig() {
  const clientId = (process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.AUTH_GOOGLE_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || '').trim();
  const redirectUri = (
    process.env.GOOGLE_CALENDAR_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 5000}/api/integrations/google-calendar/callback`
  ).trim();
  const clientOrigin = getClientOrigin();

  return {
    clientId,
    clientSecret,
    redirectUri,
    clientOrigin,
    isConfigured: Boolean(clientId && clientSecret),
  };
}

export interface GoogleCalendarConnectionMetadata {
  email?: string;
  calendarId?: string;
}

/**
 * Loads the user's Google Calendar OAuth connection and automatically refreshes
 * the access_token via refresh_token if expired or within 2 minutes of expiry.
 */
export async function getValidGoogleCalendarConnection(userId: string) {
  const rows = await db
    .select()
    .from(integrationConnections)
    .where(
      and(
        eq(integrationConnections.userId, userId),
        eq(integrationConnections.provider, 'google_calendar')
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  let accessToken = decryptToken(row.accessToken);
  const refreshToken = row.refreshToken ? decryptToken(row.refreshToken) : null;
  const expiresAtMs = row.expiresAt ? row.expiresAt.getTime() : 0;
  const isNearExpiry = expiresAtMs > 0 && expiresAtMs <= Date.now() + 2 * 60 * 1000;

  if (isNearExpiry && refreshToken) {
    const cfg = getGoogleCalendarOAuthConfig();
    if (cfg.isConfigured) {
      const refreshRes = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          access_token?: string;
          expires_in?: number;
        };

        if (refreshed.access_token) {
          accessToken = refreshed.access_token;
          const nextExpiresAt = new Date(Date.now() + (refreshed.expires_in || 3600) * 1000);

          await db
            .update(integrationConnections)
            .set({
              accessToken: encryptToken(accessToken),
              expiresAt: nextExpiresAt,
              updatedAt: new Date(),
            })
            .where(eq(integrationConnections.id, row.id));
        }
      }
    }
  }

  return {
    ...row,
    accessToken,
    refreshToken,
  };
}

// 1. Start OAuth flow: GET /api/integrations/google-calendar/connect
router.get('/connect', async (req, res) => {
  const cfg = getGoogleCalendarOAuthConfig();

  if (!cfg.isConfigured) {
    return res.redirect(`${cfg.clientOrigin}/settings?gcal=unconfigured`);
  }

  try {
    const userId = await resolveActiveUserId(req, { requireSessionInProd: true });
    const state = signOAuthState({ userId, ts: Date.now() });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      response_type: 'code',
      scope: GOOGLE_CALENDAR_SCOPES,
      access_type: 'offline',
      prompt: 'consent',
      state,
    });

    return res.redirect(`${GOOGLE_AUTH_URL}?${params.toString()}`);
  } catch (err) {
    const reason =
      err instanceof UnauthorizedSessionError
        ? 'signin_required'
        : err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)
        ? 'db_offline'
        : 'error';
    return res.redirect(`${cfg.clientOrigin}/settings?gcal=${reason}`);
  }
});

// 2. OAuth callback: GET /api/integrations/google-calendar/callback
router.get('/callback', async (req, res) => {
  const cfg = getGoogleCalendarOAuthConfig();
  const { code, state, error } = req.query;

  if (error || typeof code !== 'string' || typeof state !== 'string') {
    return res.redirect(`${cfg.clientOrigin}/settings?gcal=cancelled`);
  }

  const verified = verifyOAuthState(state);
  if (!verified) {
    return res.redirect(`${cfg.clientOrigin}/settings?gcal=invalid_state`);
  }

  try {
    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: cfg.redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const data = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!tokenRes.ok || !data.access_token) {
      console.error('[Google Calendar OAuth Callback] Exchange failed:', data.error || tokenRes.status);
      return res.redirect(`${cfg.clientOrigin}/settings?gcal=error`);
    }

    // Fetch connected Google account email for display in Settings
    let email: string | undefined;
    try {
      const userRes = await fetch(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (userRes.ok) {
        const profile = (await userRes.json()) as { email?: string };
        email = profile.email;
      }
    } catch {
      // optional display metadata
    }

    const metadata: GoogleCalendarConnectionMetadata = {
      email,
      calendarId: 'primary',
    };

    const encryptedAccessToken = encryptToken(data.access_token);
    const encryptedRefreshToken = data.refresh_token ? encryptToken(data.refresh_token) : null;
    const expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000);

    const existingRows = await db
      .select({ id: integrationConnections.id, refreshToken: integrationConnections.refreshToken })
      .from(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, verified.userId),
          eq(integrationConnections.provider, 'google_calendar')
        )
      )
      .limit(1);

    if (existingRows.length > 0) {
      await db
        .update(integrationConnections)
        .set({
          accessToken: encryptedAccessToken,
          refreshToken: encryptedRefreshToken || existingRows[0].refreshToken,
          expiresAt,
          metadata: metadata as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(integrationConnections.id, existingRows[0].id));
    } else {
      await db.insert(integrationConnections).values({
        userId: verified.userId,
        provider: 'google_calendar',
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt,
        metadata: metadata as Record<string, unknown>,
      });
    }

    return res.redirect(`${cfg.clientOrigin}/settings?gcal=connected`);
  } catch (err) {
    console.error('[Google Calendar OAuth Callback] Error:', err);
    return res.redirect(`${cfg.clientOrigin}/settings?gcal=error`);
  }
});

// 3. Connection status: GET /api/integrations/google-calendar/connection
router.get('/connection', async (req, res) => {
  const cfg = getGoogleCalendarOAuthConfig();

  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getValidGoogleCalendarConnection(userId);
    const meta = (conn?.metadata || {}) as GoogleCalendarConnectionMetadata;

    return res.json({
      oauthConfigured: cfg.isConfigured,
      connected: Boolean(conn),
      email: meta.email || null,
      calendarId: meta.calendarId || 'primary',
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.json({
        oauthConfigured: cfg.isConfigured,
        connected: false,
        email: null,
        calendarId: 'primary',
        dbOffline: true,
      });
    }
    return res.status(500).json({ error: 'Failed to load Google Calendar connection status' });
  }
});

// 4. Disconnect: DELETE /api/integrations/google-calendar/disconnect
router.delete('/disconnect', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    await db
      .delete(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, userId),
          eq(integrationConnections.provider, 'google_calendar')
        )
      );
    return res.json({ disconnected: true });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to disconnect Google Calendar' });
  }
});

export default router;
