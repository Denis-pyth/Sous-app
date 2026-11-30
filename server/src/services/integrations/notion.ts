export interface NotionPushPayload {
  title: string;
  content: string;
  apiKey?: string;
  databaseId?: string;
}

export interface NotionPushResult {
  success: boolean;
  pageId: string;
  url: string;
}

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

/**
 * Queries the target Notion database to discover the exact name of its title property
 * (e.g., "Name", "Title", "Entry", etc.) so page creation works on any database schema.
 */
async function getTitlePropertyName(databaseId: string, token: string): Promise<string> {
  const res = await fetch(`${NOTION_API_BASE}/databases/${databaseId}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion database lookup failed (${res.status}): ${errText}`);
  }

  const db = (await res.json()) as {
    properties?: Record<string, { type?: string }>;
  };

  if (db.properties) {
    for (const [propName, propDef] of Object.entries(db.properties)) {
      if (propDef.type === 'title') {
        return propName;
      }
    }
  }

  return 'Name';
}

/**
 * Converts clean Markdown standup lines into Notion block objects.
 */
function markdownToNotionBlocks(markdown: string) {
  const lines = markdown.split('\n');
  const blocks: Record<string, unknown>[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      const text = line.replace(/^#{1,3}\s+/, '');
      blocks.push({
        object: 'block',
        type: 'heading_3',
        heading_3: {
          rich_text: [{ type: 'text', text: { content: text.slice(0, 2000) } }],
        },
      });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      const text = line.replace(/^[-*]\s+/, '');
      blocks.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: {
          rich_text: [{ type: 'text', text: { content: text.slice(0, 2000) } }],
        },
      });
    } else {
      blocks.push({
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [{ type: 'text', text: { content: line.slice(0, 2000) } }],
        },
      });
    }
  }

  // Notion allows max 100 children blocks per request
  return blocks.slice(0, 100);
}

/**
 * Pushes a formatted daily standup / work log into a Notion database as a new page.
 */
export async function pushToNotion(payload: NotionPushPayload): Promise<NotionPushResult> {
  const token = payload.apiKey?.trim() || process.env.NOTION_API_KEY?.trim();
  const databaseId = payload.databaseId?.trim() || process.env.NOTION_DATABASE_ID?.trim();

  if (!token || !databaseId) {
    throw new Error(
      'Notion credentials are missing. Add your Notion Integration Token and Database ID in Settings or server/.env.'
    );
  }

  const titleProp = await getTitlePropertyName(databaseId, token);
  const children = markdownToNotionBlocks(payload.content);

  const response = await fetch(`${NOTION_API_BASE}/pages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties: {
        [titleProp]: {
          title: [
            {
              text: {
                content: payload.title.slice(0, 200),
              },
            },
          ],
        },
      },
      children,
    }),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(
      `Notion API error (${response.status}): ${(errBody as { message?: string }).message || response.statusText}`
    );
  }

  const created = (await response.json()) as { id: string; url: string };
  return {
    success: true,
    pageId: created.id,
    url: created.url,
  };
}
