export interface JiraPushPayload {
  title: string;
  content: string;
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
 */
export async function pushToJira(payload: JiraPushPayload): Promise<JiraPushResult> {
  const rawDomain = payload.domain?.trim() || process.env.JIRA_DOMAIN?.trim();
  const email = payload.email?.trim() || process.env.JIRA_EMAIL?.trim();
  const apiToken = payload.apiToken?.trim() || process.env.JIRA_API_TOKEN?.trim();
  const projectKey = payload.projectKey?.trim() || process.env.JIRA_PROJECT_KEY?.trim();

  if (!rawDomain || !email || !apiToken || !projectKey) {
    throw new Error(
      'Jira credentials are missing. Configure Domain, Email, API Token, and Project Key in Settings or server/.env.'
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
