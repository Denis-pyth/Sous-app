import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getAIProvider } from './services/ai/index.js';
import { pushToNotion } from './services/integrations/notion.js';
import { pushToJira } from './services/integrations/jira.js';
import { pushToSlack } from './services/integrations/slack.js';
import { pushToGoogleCalendar } from './services/integrations/googleCalendar.js';
import { createAuthMiddleware, getConfiguredAuthProviders } from './auth.js';
import { createAiRateLimit } from './middleware/aiRateLimit.js';
import workLogsRouter from './routes/workLogs.js';
import remindersRouter from './routes/reminders.js';
import slackOAuthRouter, {
  getUserSlackConnection,
  type SlackConnectionMetadata,
} from './routes/slackOAuth.js';
import notionOAuthRouter, {
  getUserNotionConnection,
  type NotionConnectionMetadata,
} from './routes/notionOAuth.js';
import jiraOAuthRouter, {
  getValidJiraConnection,
  type JiraConnectionMetadata,
} from './routes/jiraOAuth.js';
import googleCalendarOAuthRouter, {
  getValidGoogleCalendarConnection,
  type GoogleCalendarConnectionMetadata,
} from './routes/googleCalendarOAuth.js';
import { resolveActiveUserId, UnauthorizedSessionError } from './middleware/userContext.js';
import type { CaptureRequest, CaptureResponse, TranscribeAudioRequest } from './contracts/index.js';

dotenv.config();

const MAX_AUDIO_BASE64_LENGTH = 12 * 1024 * 1024; // ~9 MB raw audio (2-min compressed cap)

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

const allowedOrigins = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));

// Auth.js routes must be mounted before body-parser json middleware for raw stream handling
app.use('/api/auth', createAuthMiddleware());

app.use(express.json({ limit: '15mb' }));

// Health Check & active AI provider info
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    activeProvider: process.env.AI_PROVIDER || 'gemini',
    activeModel: process.env.AI_MODEL || 'gemini-3.5-flash-lite',
    dbConfigured: Boolean(process.env.DATABASE_URL),
    timestamp: new Date().toISOString(),
  });
});

/**
 * Convert raw AI SDK / provider errors into calm, user-safe messages.
 * Full details remain logged on the server for debugging.
 */
function toPublicAIError(
  err: unknown,
  action: 'compile' | 'transcribe' | 'report'
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (lower.includes('api key is missing') || lower.includes('api_key')) {
    return {
      status: 503,
      message: 'AI processing is temporarily unavailable. You can still save your note directly to your Journal.',
    };
  }
  if (
    lower.includes('429') ||
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return {
      status: 503,
      message: 'SEKH is experiencing high demand right now. Your draft is safely saved locally — please try again in a few seconds.',
    };
  }
  if (lower.includes('could not detect any speech')) {
    return {
      status: 400,
      message: 'We could not hear any speech in that recording. Please try speaking a little closer to your microphone.',
    };
  }

  switch (action) {
    case 'transcribe':
      return {
        status: 502,
        message: 'Could not transcribe your voice note right now. Please try again or switch to Write Text.',
      };
    case 'report':
      return {
        status: 502,
        message: 'Could not generate your AI report right now. Please try again shortly.',
      };
    default:
      return {
        status: 502,
        message: 'Could not compile your update right now. Your draft is safely saved locally — try again shortly or save it directly to your Journal.',
      };
  }
}

// Auth provider availability (Google, GitHub, Resend Email magic link)
app.get('/api/auth-meta/providers', (_req, res) => {
  res.json(getConfiguredAuthProviders());
});

// Persistent CRUD routes (PostgreSQL via Drizzle; 401 in prod without session, 503 when DB offline)
app.use('/api/work-logs', workLogsRouter);
app.use('/api/reminders', remindersRouter);

// Work Capture & Standup Transformation
app.post('/api/capture', ...createAiRateLimit('capture'), async (req, res) => {
  try {
    const { rawText, format = 'concise_slack' } = req.body as CaptureRequest;

    if (!rawText || !rawText.trim()) {
      return res.status(400).json({ error: 'Please enter your work notes before processing.' });
    }

    // Initialize the configured AI provider (Gemini, OpenAI, Groq, DeepSeek, etc.)
    const provider = getAIProvider();
    const result = await provider.processBraindump(rawText.trim(), format);

    const response: CaptureResponse = {
      ...result,
      loggedAt: new Date().toISOString(),
    };

    res.json(response);
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Failed to process work capture';
    console.error('[POST /api/capture] AI Processing Error:', rawMessage);
    const { status, message } = toPublicAIError(err, 'compile');
    res.status(status).json({ error: message });
  }
});

// Hands-Free Voice Note Transcription (Gemini multimodal audio, up to 2 minutes)
app.post('/api/capture/transcribe', ...createAiRateLimit('transcribe'), async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body as TranscribeAudioRequest;
    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio payload is required for transcription.' });
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
      return res.status(413).json({
        error: 'Recording is too large. Please keep voice notes under 2 minutes.',
      });
    }

    const provider = getAIProvider();
    if (!provider.transcribeAudio) {
      return res.status(501).json({
        error: `Active AI provider (${provider.name}) does not support audio transcription. Switch AI_PROVIDER=gemini or use browser dictation.`,
        unsupported: true,
      });
    }

    const transcript = await provider.transcribeAudio(audioBase64, mimeType || 'audio/webm');
    res.json({ transcript });
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Failed to transcribe voice note';
    console.error('[POST /api/capture/transcribe] Error:', rawMessage);
    const { status, message } = toPublicAIError(err, 'transcribe');
    res.status(status).json({ error: message });
  }
});

// Flexible Reporting Window Appraisal & Brag Sheet Generator
app.post('/api/work-logs/generate-review', ...createAiRateLimit('report'), async (req, res) => {
  try {
    const {
      timeframe = '1_week',
      format = 'executive_appraisal',
      logs = [],
      startDate,
      endDate,
      rangeLabel,
    } = req.body;

    const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const safeStart =
      typeof startDate === 'string' && isoDateRegex.test(startDate) ? startDate : undefined;
    const safeEnd =
      typeof endDate === 'string' && isoDateRegex.test(endDate) ? endDate : undefined;
    const safeLabel =
      typeof rangeLabel === 'string' && rangeLabel.trim()
        ? rangeLabel.trim().slice(0, 100)
        : undefined;

    const provider = getAIProvider();
    const review = await provider.generateReview(logs, timeframe, format, {
      startDate: safeStart,
      endDate: safeEnd,
      rangeLabel: safeLabel,
    });

    res.json(review);
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Failed to generate review';
    console.error('[POST /api/work-logs/generate-review] Error:', rawMessage);
    const { status, message } = toPublicAIError(err, 'report');
    res.status(status).json({ error: message });
  }
});

// -----------------------------------------------------------------------------
// Live Integrations (Notion & Jira Dispatchers)
// -----------------------------------------------------------------------------

// Multi-tenant OAuth routes (Slack, Notion, Jira Cloud, Google Calendar)
app.use('/api/integrations/slack', slackOAuthRouter);
app.use('/api/integrations/notion', notionOAuthRouter);
app.use('/api/integrations/jira', jiraOAuthRouter);
app.use('/api/integrations/google-calendar', googleCalendarOAuthRouter);

app.get('/api/integrations/status', (req, res) => {
  res.json({
    notionConfigured: Boolean(process.env.NOTION_API_KEY && process.env.NOTION_DATABASE_ID),
    notionOAuthConfigured: Boolean(
      (process.env.NOTION_CLIENT_ID || process.env.AUTH_NOTION_ID) &&
        (process.env.NOTION_CLIENT_SECRET || process.env.AUTH_NOTION_SECRET)
    ),
    jiraConfigured: Boolean(
      process.env.JIRA_DOMAIN &&
        process.env.JIRA_EMAIL &&
        process.env.JIRA_API_TOKEN &&
        process.env.JIRA_PROJECT_KEY
    ),
    jiraOAuthConfigured: Boolean(
      (process.env.JIRA_CLIENT_ID || process.env.AUTH_ATLASSIAN_ID) &&
        (process.env.JIRA_CLIENT_SECRET || process.env.AUTH_ATLASSIAN_SECRET)
    ),
    slackConfigured: Boolean(process.env.SLACK_WEBHOOK_URL),
    slackOAuthConfigured: Boolean(
      (process.env.SLACK_CLIENT_ID || process.env.AUTH_SLACK_ID) &&
        (process.env.SLACK_CLIENT_SECRET || process.env.AUTH_SLACK_SECRET)
    ),
    googleCalendarOAuthConfigured: Boolean(
      (process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID) &&
        (process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET)
    ),
  });
});

app.post('/api/integrations/google-calendar/push', async (req, res) => {
  try {
    const { title, notes, dueDate, dueTime, timeZone, items } = req.body;
    const userId = await resolveActiveUserId(req);
    const conn = await getValidGoogleCalendarConnection(userId);
    if (!conn?.accessToken) {
      return res.status(400).json({
        error: 'Google Calendar is not connected yet. Click "Connect Google Calendar" in Settings.',
      });
    }
    const meta = (conn.metadata || {}) as GoogleCalendarConnectionMetadata;

    if (Array.isArray(items) && items.length > 0) {
      const created = [];
      for (const item of items) {
        if (!item?.title) continue;
        const result = await pushToGoogleCalendar({
          accessToken: conn.accessToken,
          calendarId: meta.calendarId || 'primary',
          title: item.title,
          notes: item.notes,
          dueDate: item.dueDate || item.due_date,
          dueTime: item.dueTime || item.due_time,
          timeZone,
        });
        created.push(result);
      }
      return res.json({ success: true, count: created.length, events: created });
    }

    if (!title) {
      return res.status(400).json({ error: 'Event title is required to push to Google Calendar.' });
    }

    const result = await pushToGoogleCalendar({
      accessToken: conn.accessToken,
      calendarId: meta.calendarId || 'primary',
      title,
      notes,
      dueDate,
      dueTime,
      timeZone,
    });
    return res.json(result);
  } catch (err: unknown) {
    if (err instanceof UnauthorizedSessionError) {
      return res.status(401).json({ error: err.message, code: 'UNAUTHORIZED' });
    }
    const message = err instanceof Error ? err.message : 'Failed to push to Google Calendar';
    console.error('[POST /api/integrations/google-calendar/push] Error:', message);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/integrations/slack/push', async (req, res) => {
  try {
    const { title, content, webhookUrl } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Standup content is required to push to Slack.' });
    }

    // Look up the active user's OAuth Slack connection first (multi-tenant)
    let accessToken: string | undefined;
    let channelId: string | undefined;
    let savedWebhookUrl: string | undefined;

    try {
      const userId = await resolveActiveUserId(req);
      const conn = await getUserSlackConnection(userId);
      if (conn) {
        const meta = (conn.metadata || {}) as SlackConnectionMetadata;
        accessToken = conn.accessToken || undefined;
        channelId = meta.channelId || undefined;
        savedWebhookUrl = meta.webhookUrl || undefined;
      }
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        return res.status(401).json({ error: err.message, code: 'UNAUTHORIZED' });
      }
      // DB offline or no OAuth connection — fall back to manual/env webhook
    }

    const result = await pushToSlack({
      title,
      content,
      accessToken,
      channelId,
      webhookUrl: webhookUrl || savedWebhookUrl,
    });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to push to Slack';
    console.error('[POST /api/integrations/slack/push] Error:', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/integrations/notion/push', async (req, res) => {
  try {
    const { title, content, apiKey, databaseId } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required to push to Notion.' });
    }

    // Look up the active user's encrypted Notion OAuth connection first (multi-tenant)
    let oauthToken: string | undefined;
    let savedDatabaseId: string | undefined;

    try {
      const userId = await resolveActiveUserId(req);
      const conn = await getUserNotionConnection(userId);
      if (conn) {
        const meta = (conn.metadata || {}) as NotionConnectionMetadata;
        oauthToken = conn.accessToken || undefined;
        savedDatabaseId = meta.databaseId || undefined;
      }
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        return res.status(401).json({ error: err.message, code: 'UNAUTHORIZED' });
      }
      // DB offline or no OAuth connection — fall back to env/provided credentials
    }

    const result = await pushToNotion({
      title,
      content,
      apiKey: oauthToken || apiKey,
      databaseId: databaseId || savedDatabaseId,
    });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to push to Notion';
    console.error('[POST /api/integrations/notion/push] Error:', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/integrations/jira/push', async (req, res) => {
  try {
    const { title, content, domain, email, apiToken, projectKey } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required to create a Jira issue.' });
    }

    // Look up the active user's encrypted Jira OAuth connection (auto-refreshes if near expiry)
    let accessToken: string | undefined;
    let cloudId: string | undefined;
    let siteUrl: string | undefined;
    let savedProjectKey: string | undefined;

    try {
      const userId = await resolveActiveUserId(req);
      const conn = await getValidJiraConnection(userId);
      if (conn) {
        const meta = (conn.metadata || {}) as JiraConnectionMetadata;
        accessToken = conn.accessToken || undefined;
        cloudId = meta.cloudId || undefined;
        siteUrl = meta.siteUrl || undefined;
        savedProjectKey = meta.projectKey || undefined;
      }
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        return res.status(401).json({ error: err.message, code: 'UNAUTHORIZED' });
      }
      // DB offline or no OAuth connection — fall back to env/provided credentials
    }

    const result = await pushToJira({
      title,
      content,
      accessToken,
      cloudId,
      siteUrl,
      domain,
      email,
      apiToken,
      projectKey: projectKey || savedProjectKey,
    });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to push to Jira';
    console.error('[POST /api/integrations/jira/push] Error:', message);
    res.status(500).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`[SEKH Server] Listening on http://localhost:${PORT}`);
  console.log(`[SEKH Server] Configured AI Provider: ${process.env.AI_PROVIDER || 'gemini'}`);
});
