import crypto from 'crypto';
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

const router = Router();

const SLACK_SCOPES = 'incoming-webhook,chat:write,channels:read,groups:read';

function getSlackOAuthConfig() {
  const clientId = (process.env.SLACK_CLIENT_ID || process.env.AUTH_SLACK_ID || '').trim();
  const clientSecret = (process.env.SLACK_CLIENT_SECRET || process.env.AUTH_SLACK_SECRET || '').trim();
  const redirectUri = (
    process.env.SLACK_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 5000}/api/integrations/slack/callback`
  ).trim();
  const clientOrigin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim();

  return {
    clientId,
    clientSecret,
    redirectUri,
    clientOrigin,
    isConfigured: Boolean(clientId && clientSecret),
  };
}

function getStateSecret(): string {
  return process.env.AUTH_SECRET || 'development_secret_change_in_production';
}

function signOAuthState(payload: { userId: string; ts: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOAuthState(state: string): { userId: string; ts: number } | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    // Valid for 15 minutes
    if (typeof parsed.userId !== 'string' || Date.now() - parsed.ts > 15 * 60 * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface SlackConnectionMetadata {
  teamName?: string;
  channelId?: string;
  channelName?: string;
  webhookUrl?: string;
  botUserId?: string;
}

export async function getUserSlackConnection(userId: string) {
  const rows = await db
    .select()
    .from(integrationConnections)
    .where(
      and(
        eq(integrationConnections.userId, userId),
        eq(integrationConnections.provider, 'slack')
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    ...row,
    accessToken: decryptToken(row.accessToken),
    refreshToken: row.refreshToken ? decryptToken(row.refreshToken) : null,
  };
}

// 1. Start OAuth flow: GET /api/integrations/slack/connect
router.get('/connect', async (req, res) => {
  const cfg = getSlackOAuthConfig();

  if (!cfg.isConfigured) {
    return res.redirect(`${cfg.clientOrigin}/settings?slack=unconfigured`);
  }

  try {
    const userId = await resolveActiveUserId(req, { requireSessionInProd: true });
    const state = signOAuthState({ userId, ts: Date.now() });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      scope: SLACK_SCOPES,
      redirect_uri: cfg.redirectUri,
      state,
    });

    return res.redirect(`https://slack.com/oauth/v2/authorize?${params.toString()}`);
  } catch (err) {
    const reason =
      err instanceof UnauthorizedSessionError
        ? 'signin_required'
        : err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)
        ? 'db_offline'
        : 'error';
    return res.redirect(`${cfg.clientOrigin}/settings?slack=${reason}`);
  }
});

// 2. OAuth callback: GET /api/integrations/slack/callback
router.get('/callback', async (req, res) => {
  const cfg = getSlackOAuthConfig();
  const { code, state, error } = req.query;

  if (error || typeof code !== 'string' || typeof state !== 'string') {
    return res.redirect(`${cfg.clientOrigin}/settings?slack=cancelled`);
  }

  const verified = verifyOAuthState(state);
  if (!verified) {
    return res.redirect(`${cfg.clientOrigin}/settings?slack=invalid_state`);
  }

  try {
    const tokenRes = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: cfg.redirectUri,
      }),
    });

    const data = (await tokenRes.json()) as any;
    if (!data.ok || !data.access_token) {
      console.error('[Slack OAuth Callback] Exchange failed:', data.error);
      return res.redirect(`${cfg.clientOrigin}/settings?slack=error`);
    }

    const metadata: SlackConnectionMetadata = {
      teamName: data.team?.name || 'Slack Workspace',
      channelId: data.incoming_webhook?.channel_id || undefined,
      channelName: data.incoming_webhook?.channel || undefined,
      webhookUrl: data.incoming_webhook?.url || undefined,
      botUserId: data.bot_user_id || undefined,
    };

    const encryptedAccessToken = encryptToken(data.access_token);
    const existing = await getUserSlackConnection(verified.userId);
    if (existing) {
      await db
        .update(integrationConnections)
        .set({
          accessToken: encryptedAccessToken,
          workspaceId: data.team?.id || existing.workspaceId,
          metadata: metadata as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(integrationConnections.id, existing.id));
    } else {
      await db.insert(integrationConnections).values({
        userId: verified.userId,
        provider: 'slack',
        accessToken: encryptedAccessToken,
        workspaceId: data.team?.id || null,
        metadata: metadata as Record<string, unknown>,
      });
    }

    return res.redirect(`${cfg.clientOrigin}/settings?slack=connected`);
  } catch (err) {
    console.error('[Slack OAuth Callback] Error:', err);
    return res.redirect(`${cfg.clientOrigin}/settings?slack=error`);
  }
});

// 3. Get current user's Slack connection status: GET /api/integrations/slack/connection
router.get('/connection', async (req, res) => {
  const cfg = getSlackOAuthConfig();

  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getUserSlackConnection(userId);
    const meta = (conn?.metadata || {}) as SlackConnectionMetadata;

    return res.json({
      oauthConfigured: cfg.isConfigured,
      connected: Boolean(conn),
      teamName: meta.teamName || null,
      channelId: meta.channelId || null,
      channelName: meta.channelName || null,
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.json({
        oauthConfigured: cfg.isConfigured,
        connected: false,
        teamName: null,
        channelId: null,
        channelName: null,
        dbOffline: true,
      });
    }
    return res.status(500).json({ error: 'Failed to load Slack connection status' });
  }
});

// 4. List channels for connected user: GET /api/integrations/slack/channels
router.get('/channels', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getUserSlackConnection(userId);
    if (!conn?.accessToken) {
      return res.status(404).json({ error: 'Slack workspace is not connected.' });
    }

    const slackRes = await fetch(
      'https://slack.com/api/conversations.list?types=public_channel,private_channel&exclude_archived=true&limit=100',
      {
        headers: {
          Authorization: `Bearer ${conn.accessToken}`,
        },
      }
    );

    const data = (await slackRes.json()) as any;
    if (!data.ok) {
      return res.status(502).json({
        error: `Slack API error: ${data.error || 'Unable to fetch channels'}`,
      });
    }

    const channels = (data.channels || []).map((c: any) => ({
      id: c.id as string,
      name: c.name as string,
      isPrivate: Boolean(c.is_private),
    }));

    return res.json({ channels });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to load Slack channels' });
  }
});

// 5. Update selected target channel: PATCH /api/integrations/slack/channel
router.patch('/channel', async (req, res) => {
  try {
    const { channelId, channelName } = req.body as { channelId?: string; channelName?: string };
    if (!channelId) {
      return res.status(400).json({ error: 'channelId is required' });
    }

    const userId = await resolveActiveUserId(req);
    const conn = await getUserSlackConnection(userId);
    if (!conn) {
      return res.status(404).json({ error: 'Slack workspace is not connected.' });
    }

    const existingMeta = (conn.metadata || {}) as SlackConnectionMetadata;
    const nextMeta: SlackConnectionMetadata = {
      ...existingMeta,
      channelId,
      channelName: channelName || channelId,
    };

    await db
      .update(integrationConnections)
      .set({
        metadata: nextMeta as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(integrationConnections.id, conn.id));

    return res.json({
      connected: true,
      teamName: nextMeta.teamName || null,
      channelId: nextMeta.channelId || null,
      channelName: nextMeta.channelName || null,
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to update Slack channel' });
  }
});

// 6. Disconnect Slack workspace: DELETE /api/integrations/slack/disconnect
router.delete('/disconnect', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    await db
      .delete(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, userId),
          eq(integrationConnections.provider, 'slack')
        )
      );
    return res.json({ disconnected: true });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to disconnect Slack' });
  }
});

export default router;
