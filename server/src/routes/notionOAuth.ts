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
const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

function getNotionOAuthConfig() {
  const clientId = (process.env.NOTION_CLIENT_ID || process.env.AUTH_NOTION_ID || '').trim();
  const clientSecret = (process.env.NOTION_CLIENT_SECRET || process.env.AUTH_NOTION_SECRET || '').trim();
  const redirectUri = (
    process.env.NOTION_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 5000}/api/integrations/notion/callback`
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

export interface NotionConnectionMetadata {
  workspaceName?: string;
  workspaceIcon?: string | null;
  databaseId?: string;
  databaseName?: string;
  botId?: string;
}

export async function getUserNotionConnection(userId: string) {
  const rows = await db
    .select()
    .from(integrationConnections)
    .where(
      and(
        eq(integrationConnections.userId, userId),
        eq(integrationConnections.provider, 'notion')
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    ...row,
    accessToken: decryptToken(row.accessToken),
  };
}

async function searchNotionDatabases(accessToken: string): Promise<{ id: string; title: string }[]> {
  const res = await fetch(`${NOTION_API_BASE}/search`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      filter: { value: 'database', property: 'object' },
      page_size: 50,
    }),
  });

  if (!res.ok) {
    return [];
  }

  const data = (await res.json()) as { results?: any[] };
  return (data.results || []).map((dbItem) => {
    const titleParts = Array.isArray(dbItem.title)
      ? dbItem.title.map((t: any) => t.plain_text || '').join('')
      : '';
    return {
      id: dbItem.id as string,
      title: titleParts.trim() || 'Untitled Database',
    };
  });
}

// 1. Start OAuth flow: GET /api/integrations/notion/connect
router.get('/connect', async (req, res) => {
  const cfg = getNotionOAuthConfig();

  if (!cfg.isConfigured) {
    return res.redirect(`${cfg.clientOrigin}/settings?notion=unconfigured`);
  }

  try {
    const userId = await resolveActiveUserId(req, { requireSessionInProd: true });
    const state = signOAuthState({ userId, ts: Date.now() });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      response_type: 'code',
      owner: 'user',
      redirect_uri: cfg.redirectUri,
      state,
    });

    return res.redirect(`${NOTION_API_BASE}/oauth/authorize?${params.toString()}`);
  } catch (err) {
    const reason =
      err instanceof UnauthorizedSessionError
        ? 'signin_required'
        : err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)
        ? 'db_offline'
        : 'error';
    return res.redirect(`${cfg.clientOrigin}/settings?notion=${reason}`);
  }
});

// 2. OAuth callback: GET /api/integrations/notion/callback
router.get('/callback', async (req, res) => {
  const cfg = getNotionOAuthConfig();
  const { code, state, error } = req.query;

  if (error || typeof code !== 'string' || typeof state !== 'string') {
    return res.redirect(`${cfg.clientOrigin}/settings?notion=cancelled`);
  }

  const verified = verifyOAuthState(state);
  if (!verified) {
    return res.redirect(`${cfg.clientOrigin}/settings?notion=invalid_state`);
  }

  try {
    const basicAuth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
    const tokenRes = await fetch(`${NOTION_API_BASE}/oauth/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: cfg.redirectUri,
      }),
    });

    const data = (await tokenRes.json()) as any;
    if (!tokenRes.ok || !data.access_token) {
      console.error('[Notion OAuth Callback] Exchange failed:', data.error || tokenRes.status);
      return res.redirect(`${cfg.clientOrigin}/settings?notion=error`);
    }

    // Auto-select the first shared database if available so user can push immediately
    const databases = await searchNotionDatabases(data.access_token).catch(() => []);
    const firstDb = databases[0];

    const metadata: NotionConnectionMetadata = {
      workspaceName: data.workspace_name || 'Notion Workspace',
      workspaceIcon: data.workspace_icon || null,
      botId: data.bot_id || undefined,
      databaseId: firstDb?.id,
      databaseName: firstDb?.title,
    };

    const encryptedAccessToken = encryptToken(data.access_token);
    const existing = await getUserNotionConnection(verified.userId);
    if (existing) {
      await db
        .update(integrationConnections)
        .set({
          accessToken: encryptedAccessToken,
          workspaceId: data.workspace_id || existing.workspaceId,
          metadata: metadata as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(integrationConnections.id, existing.id));
    } else {
      await db.insert(integrationConnections).values({
        userId: verified.userId,
        provider: 'notion',
        accessToken: encryptedAccessToken,
        workspaceId: data.workspace_id || null,
        metadata: metadata as Record<string, unknown>,
      });
    }

    return res.redirect(`${cfg.clientOrigin}/settings?notion=connected`);
  } catch (err) {
    console.error('[Notion OAuth Callback] Error:', err);
    return res.redirect(`${cfg.clientOrigin}/settings?notion=error`);
  }
});

// 3. Get current user's Notion connection status: GET /api/integrations/notion/connection
router.get('/connection', async (req, res) => {
  const cfg = getNotionOAuthConfig();

  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getUserNotionConnection(userId);
    const meta = (conn?.metadata || {}) as NotionConnectionMetadata;

    return res.json({
      oauthConfigured: cfg.isConfigured,
      connected: Boolean(conn),
      workspaceName: meta.workspaceName || null,
      databaseId: meta.databaseId || null,
      databaseName: meta.databaseName || null,
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.json({
        oauthConfigured: cfg.isConfigured,
        connected: false,
        workspaceName: null,
        databaseId: null,
        databaseName: null,
        dbOffline: true,
      });
    }
    return res.status(500).json({ error: 'Failed to load Notion connection status' });
  }
});

// 4. List shared Notion databases: GET /api/integrations/notion/databases
router.get('/databases', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getUserNotionConnection(userId);
    if (!conn?.accessToken) {
      return res.status(404).json({ error: 'Notion workspace is not connected.' });
    }

    const databases = await searchNotionDatabases(conn.accessToken);
    return res.json({ databases });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to load Notion databases' });
  }
});

// 5. Update selected target database: PATCH /api/integrations/notion/database
router.patch('/database', async (req, res) => {
  try {
    const { databaseId, databaseName } = req.body as { databaseId?: string; databaseName?: string };
    if (!databaseId) {
      return res.status(400).json({ error: 'databaseId is required' });
    }

    const userId = await resolveActiveUserId(req);
    const conn = await getUserNotionConnection(userId);
    if (!conn) {
      return res.status(404).json({ error: 'Notion workspace is not connected.' });
    }

    const existingMeta = (conn.metadata || {}) as NotionConnectionMetadata;
    const nextMeta: NotionConnectionMetadata = {
      ...existingMeta,
      databaseId,
      databaseName: databaseName || databaseId,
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
      workspaceName: nextMeta.workspaceName || null,
      databaseId: nextMeta.databaseId || null,
      databaseName: nextMeta.databaseName || null,
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to update Notion database' });
  }
});

// 6. Disconnect Notion workspace: DELETE /api/integrations/notion/disconnect
router.delete('/disconnect', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    await db
      .delete(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, userId),
          eq(integrationConnections.provider, 'notion')
        )
      );
    return res.json({ disconnected: true });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to disconnect Notion' });
  }
});

export default router;
