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

const ATLASSIAN_AUTH_URL = 'https://auth.atlassian.com/authorize';
const ATLASSIAN_TOKEN_URL = 'https://auth.atlassian.com/oauth/token';
const ATLASSIAN_RESOURCES_URL = 'https://api.atlassian.com/oauth/token/accessible-resources';
const JIRA_SCOPES = 'read:jira-user read:jira-work write:jira-work offline_access';

function getJiraOAuthConfig() {
  const clientId = (process.env.JIRA_CLIENT_ID || process.env.AUTH_ATLASSIAN_ID || '').trim();
  const clientSecret = (process.env.JIRA_CLIENT_SECRET || process.env.AUTH_ATLASSIAN_SECRET || '').trim();
  const redirectUri = (
    process.env.JIRA_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 5000}/api/integrations/jira/callback`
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

export interface JiraSiteOption {
  id: string;
  name: string;
  url: string;
}

export interface JiraConnectionMetadata {
  cloudId?: string;
  siteName?: string;
  siteUrl?: string;
  projectKey?: string;
  projectName?: string;
  sites?: JiraSiteOption[];
}

async function fetchAccessibleJiraSites(accessToken: string): Promise<JiraSiteOption[]> {
  const res = await fetch(ATLASSIAN_RESOURCES_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) return [];
  const sites = (await res.json()) as any[];
  return (Array.isArray(sites) ? sites : []).map((s) => ({
    id: s.id as string,
    name: (s.name as string) || 'Jira Site',
    url: (s.url as string) || '',
  }));
}

async function fetchJiraProjects(
  accessToken: string,
  cloudId: string
): Promise<{ key: string; name: string }[]> {
  const res = await fetch(
    `https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3/project/search?maxResults=50`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { values?: any[] };
  return (data.values || []).map((p) => ({
    key: p.key as string,
    name: (p.name as string) || p.key,
  }));
}

/**
 * Loads the user's Jira OAuth connection and automatically rotates the refresh_token
 * if the access_token is expired or within 2 minutes of expiry.
 */
export async function getValidJiraConnection(userId: string) {
  const rows = await db
    .select()
    .from(integrationConnections)
    .where(
      and(
        eq(integrationConnections.userId, userId),
        eq(integrationConnections.provider, 'jira')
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
    const cfg = getJiraOAuthConfig();
    if (cfg.isConfigured) {
      const refreshRes = await fetch(ATLASSIAN_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          refresh_token: refreshToken,
        }),
      });

      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
        };

        if (refreshed.access_token) {
          accessToken = refreshed.access_token;
          const nextRefresh = refreshed.refresh_token || refreshToken;
          const nextExpiresAt = new Date(Date.now() + (refreshed.expires_in || 3600) * 1000);

          await db
            .update(integrationConnections)
            .set({
              accessToken: encryptToken(accessToken),
              refreshToken: encryptToken(nextRefresh),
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

// 1. Start OAuth flow: GET /api/integrations/jira/connect
router.get('/connect', async (req, res) => {
  const cfg = getJiraOAuthConfig();

  if (!cfg.isConfigured) {
    return res.redirect(`${cfg.clientOrigin}/settings?jira=unconfigured`);
  }

  try {
    const userId = await resolveActiveUserId(req, { requireSessionInProd: true });
    const state = signOAuthState({ userId, ts: Date.now() });

    const params = new URLSearchParams({
      audience: 'api.atlassian.com',
      client_id: cfg.clientId,
      scope: JIRA_SCOPES,
      redirect_uri: cfg.redirectUri,
      state,
      response_type: 'code',
      prompt: 'consent',
    });

    return res.redirect(`${ATLASSIAN_AUTH_URL}?${params.toString()}`);
  } catch (err) {
    const reason =
      err instanceof UnauthorizedSessionError
        ? 'signin_required'
        : err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)
        ? 'db_offline'
        : 'error';
    return res.redirect(`${cfg.clientOrigin}/settings?jira=${reason}`);
  }
});

// 2. OAuth callback: GET /api/integrations/jira/callback
router.get('/callback', async (req, res) => {
  const cfg = getJiraOAuthConfig();
  const { code, state, error } = req.query;

  if (error || typeof code !== 'string' || typeof state !== 'string') {
    return res.redirect(`${cfg.clientOrigin}/settings?jira=cancelled`);
  }

  const verified = verifyOAuthState(state);
  if (!verified) {
    return res.redirect(`${cfg.clientOrigin}/settings?jira=invalid_state`);
  }

  try {
    const tokenRes = await fetch(ATLASSIAN_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: cfg.redirectUri,
      }),
    });

    const data = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!tokenRes.ok || !data.access_token) {
      console.error('[Jira OAuth Callback] Exchange failed:', data.error || tokenRes.status);
      return res.redirect(`${cfg.clientOrigin}/settings?jira=error`);
    }

    const sites = await fetchAccessibleJiraSites(data.access_token);
    const primarySite = sites[0];
    const projects = primarySite
      ? await fetchJiraProjects(data.access_token, primarySite.id).catch(() => [])
      : [];
    const firstProject = projects[0];

    const metadata: JiraConnectionMetadata = {
      cloudId: primarySite?.id,
      siteName: primarySite?.name || 'Jira Cloud',
      siteUrl: primarySite?.url,
      projectKey: firstProject?.key,
      projectName: firstProject?.name,
      sites,
    };

    const encryptedAccessToken = encryptToken(data.access_token);
    const encryptedRefreshToken = data.refresh_token ? encryptToken(data.refresh_token) : null;
    const expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000);

    const existingRows = await db
      .select({ id: integrationConnections.id })
      .from(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, verified.userId),
          eq(integrationConnections.provider, 'jira')
        )
      )
      .limit(1);

    if (existingRows.length > 0) {
      await db
        .update(integrationConnections)
        .set({
          accessToken: encryptedAccessToken,
          refreshToken: encryptedRefreshToken,
          expiresAt,
          workspaceId: primarySite?.id || null,
          domain: primarySite?.url || null,
          metadata: metadata as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(integrationConnections.id, existingRows[0].id));
    } else {
      await db.insert(integrationConnections).values({
        userId: verified.userId,
        provider: 'jira',
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt,
        workspaceId: primarySite?.id || null,
        domain: primarySite?.url || null,
        metadata: metadata as Record<string, unknown>,
      });
    }

    return res.redirect(`${cfg.clientOrigin}/settings?jira=connected`);
  } catch (err) {
    console.error('[Jira OAuth Callback] Error:', err);
    return res.redirect(`${cfg.clientOrigin}/settings?jira=error`);
  }
});

// 3. Get current user's Jira connection status: GET /api/integrations/jira/connection
router.get('/connection', async (req, res) => {
  const cfg = getJiraOAuthConfig();

  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getValidJiraConnection(userId);
    const meta = (conn?.metadata || {}) as JiraConnectionMetadata;

    return res.json({
      oauthConfigured: cfg.isConfigured,
      connected: Boolean(conn),
      cloudId: meta.cloudId || null,
      siteName: meta.siteName || null,
      siteUrl: meta.siteUrl || null,
      projectKey: meta.projectKey || null,
      projectName: meta.projectName || null,
      sites: Array.isArray(meta.sites) ? meta.sites : [],
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.json({
        oauthConfigured: cfg.isConfigured,
        connected: false,
        cloudId: null,
        siteName: null,
        siteUrl: null,
        projectKey: null,
        projectName: null,
        sites: [],
        dbOffline: true,
      });
    }
    return res.status(500).json({ error: 'Failed to load Jira connection status' });
  }
});

// 4. List Jira projects for the active (or requested) cloudId: GET /api/integrations/jira/projects
router.get('/projects', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    const conn = await getValidJiraConnection(userId);
    if (!conn?.accessToken) {
      return res.status(404).json({ error: 'Jira Cloud is not connected.' });
    }

    const meta = (conn.metadata || {}) as JiraConnectionMetadata;
    const requestedCloudId =
      typeof req.query.cloudId === 'string' && req.query.cloudId.trim()
        ? req.query.cloudId.trim()
        : meta.cloudId;

    if (!requestedCloudId) {
      return res.json({ projects: [] });
    }

    const projects = await fetchJiraProjects(conn.accessToken, requestedCloudId);
    return res.json({ projects });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to load Jira projects' });
  }
});

// 5. Update selected Jira site/project: PATCH /api/integrations/jira/project
router.patch('/project', async (req, res) => {
  try {
    const { cloudId, siteName, siteUrl, projectKey, projectName } = req.body as {
      cloudId?: string;
      siteName?: string;
      siteUrl?: string;
      projectKey?: string;
      projectName?: string;
    };

    const userId = await resolveActiveUserId(req);
    const conn = await getValidJiraConnection(userId);
    if (!conn) {
      return res.status(404).json({ error: 'Jira Cloud is not connected.' });
    }

    const existingMeta = (conn.metadata || {}) as JiraConnectionMetadata;
    const nextMeta: JiraConnectionMetadata = {
      ...existingMeta,
      ...(cloudId ? { cloudId } : {}),
      ...(siteName ? { siteName } : {}),
      ...(siteUrl ? { siteUrl } : {}),
      ...(projectKey !== undefined ? { projectKey } : {}),
      ...(projectName !== undefined ? { projectName } : {}),
    };

    await db
      .update(integrationConnections)
      .set({
        workspaceId: nextMeta.cloudId || conn.workspaceId,
        domain: nextMeta.siteUrl || conn.domain,
        metadata: nextMeta as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(integrationConnections.id, conn.id));

    return res.json({
      connected: true,
      cloudId: nextMeta.cloudId || null,
      siteName: nextMeta.siteName || null,
      siteUrl: nextMeta.siteUrl || null,
      projectKey: nextMeta.projectKey || null,
      projectName: nextMeta.projectName || null,
      sites: Array.isArray(nextMeta.sites) ? nextMeta.sites : [],
    });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to update Jira project' });
  }
});

// 6. Disconnect Jira Cloud: DELETE /api/integrations/jira/disconnect
router.delete('/disconnect', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    await db
      .delete(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, userId),
          eq(integrationConnections.provider, 'jira')
        )
      );
    return res.json({ disconnected: true });
  } catch (err) {
    if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
      return res.status(503).json({ error: 'Database unavailable', offline: true });
    }
    return res.status(500).json({ error: 'Failed to disconnect Jira Cloud' });
  }
});

export default router;
