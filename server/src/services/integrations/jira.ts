export interface JiraPushPayload {
  title: string;
  content: string;
  /** Multi-tenant Atlassian OAuth 3LO Bearer token (preferred) */
  accessToken?: string;
  /** Atlassian Cloud Site ID for OAuth API calls */
  cloudId?: string;
  /** Atlassian Site URL for clickable browse links */
  siteUrl?: string;
  /** Legacy / .env Basic Auth fallback */
  domain?: string;
  email?: string;
  apiToken?: string;
  projectKey?: string;
}

export interface JiraPushResult {
  success: boolean;
  issueKey: string;
  url: string;
}

/**
 * Converts Markdown standup text into Atlassian Document Format (ADF)
 * required by Jira Cloud REST API v3.
 */
function markdownToAdf(markdown: string) {
  const lines = markdown.split('\n');
  const content: Record<string, unknown>[] = [];
  let currentBulletItems: Record<string, unknown>[] = [];

  const flushBullets = () => {
    if (currentBulletItems.length > 0) {
      content.push({
        type: 'bulletList',
        content: currentBulletItems,
      });
      currentBulletItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushBullets();
      continue;
    }

    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      flushBullets();
      const text = line.replace(/^#{1,3}\s+/, '');
      content.push({
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text }],
      });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      const text = line.replace(/^[-*]\s+/, '');
      currentBulletItems.push({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text }],
          },
        ],
      });
    } else {
      flushBullets();
      content.push({
        type: 'paragraph',
        content: [{ type: 'text', text: line }],
      });
    }
  }

  flushBullets();

  if (content.length === 0) {
    content.push({
      type: 'paragraph',
      content: [{ type: 'text', text: markdown || 'Daily Work Log' }],
    });
  }

  return {
    type: 'doc',
    version: 1,
    content,
  };
}

/**
 * Creates a Jira issue in the specified project using Jira Cloud REST API v3.
 * Priority:
 * 1. User's connected Atlassian OAuth 3LO Bearer token + cloudId
 * 2. Server-level Basic Auth (.env fallback)
 */
export async function pushToJira(payload: JiraPushPayload): Promise<JiraPushResult> {
  const projectKey = payload.projectKey?.trim() || process.env.JIRA_PROJECT_KEY?.trim();

  // 1. Multi-tenant Atlassian OAuth 3LO path
  if (payload.accessToken && payload.cloudId) {
    if (!projectKey) {
      throw new Error('Select a target Jira project in Settings → Jira Cloud before pushing.');
    }

    const endpoint = `https://api.atlassian.com/ex/jira/${payload.cloudId}/rest/api/3/issue`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${payload.accessToken}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey.toUpperCase() },
          summary: payload.title.slice(0, 250),
          issuetype: { name: 'Task' },
          description: markdownToAdf(payload.content),
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Jira API error (${response.status}): ${errText || response.statusText}`);
    }

    const created = (await response.json()) as { id: string; key: string };
    const cleanSite = (payload.siteUrl || '').replace(/\/+$/, '');
    return {
      success: true,
      issueKey: created.key,
      url: cleanSite ? `${cleanSite}/browse/${created.key}` : `https://atlassian.net/browse/${created.key}`,
    };
  }

  // 2. Server .env Basic Auth fallback
  const rawDomain = payload.domain?.trim() || process.env.JIRA_DOMAIN?.trim();
  const email = payload.email?.trim() || process.env.JIRA_EMAIL?.trim();
  const apiToken = payload.apiToken?.trim() || process.env.JIRA_API_TOKEN?.trim();

  if (!rawDomain || !email || !apiToken || !projectKey) {
    throw new Error(
      'Jira Cloud is not connected yet. Click "Connect Jira Cloud" in Settings to link your workspace.'
    );
  }

  const cleanDomain = rawDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const authHeader = Buffer.from(`${email}:${apiToken}`).toString('base64');
  const endpoint = `https://${cleanDomain}/rest/api/3/issue`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey.toUpperCase() },
        summary: payload.title.slice(0, 250),
        issuetype: { name: 'Task' },
        description: markdownToAdf(payload.content),
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Jira API error (${response.status}): ${errText || response.statusText}`);
  }

  const created = (await response.json()) as { id: string; key: string };
  return {
    success: true,
    issueKey: created.key,
    url: `https://${cleanDomain}/browse/${created.key}`,
  };
}
