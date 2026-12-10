export interface SlackPushOptions {
  title?: string;
  content: string;
  /** Per-user OAuth bot token (preferred for multi-tenant SaaS) */
  accessToken?: string;
  /** Target Slack channel ID when posting with an OAuth bot token */
  channelId?: string;
  /** Incoming Webhook URL (from OAuth grant, UI Settings, or .env fallback) */
  webhookUrl?: string;
}

export interface SlackPushResult {
  success: boolean;
  provider: 'slack';
  mode: 'oauth_bot' | 'webhook';
  channel?: string;
}

/**
 * Converts standard Markdown bold/headings cleanly to Slack mrkdwn.
 */
function toSlackMrkdwn(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+(.+)$/gm, '*$1*')
    .replace(/\*\*(.+?)\*\*/g, '*$1*');
}

function buildSlackBlocks(headerText: string, formattedBody: string) {
  return [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: headerText.slice(0, 150),
        emoji: true,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: formattedBody.slice(0, 3000),
      },
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: '_Logged via Logit Work Journal_',
        },
      ],
    },
  ];
}

/**
 * Posts a daily standup update to Slack.
 * Priority:
 * 1. User's connected Slack OAuth bot token + selected channel (`chat.postMessage`)
 * 2. User's OAuth incoming_webhook URL or manual webhook URL / SLACK_WEBHOOK_URL
 */
export async function pushToSlack(options: SlackPushOptions): Promise<SlackPushResult> {
  const formattedBody = toSlackMrkdwn(options.content.trim());
  const headerText =
    options.title ||
    `Daily Standup — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  const blocks = buildSlackBlocks(headerText, formattedBody);

  // 1. Multi-tenant OAuth Bot Token path
  if (options.accessToken && options.channelId) {
    const response = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Authorization: `Bearer ${options.accessToken}`,
      },
      body: JSON.stringify({
        channel: options.channelId,
        text: `${headerText}\n\n${formattedBody}`,
        blocks,
      }),
    });

    const data = (await response.json()) as { ok?: boolean; error?: string; channel?: string };
    if (!response.ok || !data.ok) {
      throw new Error(
        `Slack API error: ${data.error || response.statusText}. Make sure the Logit app is invited to that channel.`
      );
    }

    return {
      success: true,
      provider: 'slack',
      mode: 'oauth_bot',
      channel: data.channel || options.channelId,
    };
  }

  // 2. Incoming Webhook path (OAuth incoming_webhook or manual/env webhook)
  const webhookUrl = (options.webhookUrl || process.env.SLACK_WEBHOOK_URL || '').trim();

  if (!webhookUrl) {
    throw new Error(
      'Slack is not connected yet. Click "Connect Slack" in Settings to link your workspace.'
    );
  }

  if (!webhookUrl.startsWith('https://hooks.slack.com/')) {
    throw new Error('Invalid Slack Webhook URL. It must start with https://hooks.slack.com/.');
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: `${headerText}\n\n${formattedBody}`,
      blocks,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Slack webhook rejected request (${response.status}): ${errText || response.statusText}`
    );
  }

  return { success: true, provider: 'slack', mode: 'webhook' };
}
