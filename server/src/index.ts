import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getAIProvider } from './services/ai/index.js';
import { pushToNotion } from './services/integrations/notion.js';
import { pushToJira } from './services/integrations/jira.js';
import { pushToSlack } from './services/integrations/slack.js';
import { createAuthMiddleware } from './auth.js';
import workLogsRouter from './routes/workLogs.js';
import remindersRouter from './routes/reminders.js';
import slackOAuthRouter, {
  getUserSlackConnection,
  type SlackConnectionMetadata,
} from './routes/slackOAuth.js';
import { resolveActiveUserId } from './middleware/userContext.js';
import type { CaptureRequest, CaptureResponse, TranscribeAudioRequest } from './contracts/index.js';

dotenv.config();

const app = express();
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
    activeModel: process.env.AI_MODEL || 'gemini-2.5-flash',
    dbConfigured: Boolean(process.env.DATABASE_URL),
    timestamp: new Date().toISOString(),
  });
});

// Persistent CRUD routes (PostgreSQL via Drizzle, graceful 503 when DB is offline)
app.use('/api/work-logs', workLogsRouter);
app.use('/api/reminders', remindersRouter);

// Work Capture & Standup Transformation
app.post('/api/capture', async (req, res) => {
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
    const message = err instanceof Error ? err.message : 'Failed to process work capture';
    console.error('[POST /api/capture] AI Processing Error:', message);
    // Fail gracefully with a clear descriptive error message
    res.status(500).json({ error: message });
  }
});

// Hands-Free Voice Note Transcription (Gemini 2.5 Flash multimodal audio)
app.post('/api/capture/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body as TranscribeAudioRequest;
    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio payload is required for transcription.' });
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
    const message = err instanceof Error ? err.message : 'Failed to transcribe voice note';
    console.error('[POST /api/capture/transcribe] Error:', message);
    res.status(500).json({ error: message });
  }
});

// 3-to-6 Month Performance Appraisal & Brag Sheet Generator
app.post('/api/work-logs/generate-review', async (req, res) => {
  try {
    const { timeframe = '3_months', format = 'executive_appraisal', logs = [] } = req.body;

    const provider = getAIProvider();
    const review = await provider.generateReview(logs, timeframe, format);

    res.json(review);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate review';
    console.error('[POST /api/work-logs/generate-review] Error:', message);
    res.status(500).json({ error: message });
  }
});

// -----------------------------------------------------------------------------
// Live Integrations (Notion & Jira Dispatchers)
// -----------------------------------------------------------------------------

// Multi-tenant Slack OAuth routes (/connect, /callback, /connection, /channels, /channel, /disconnect)
app.use('/api/integrations/slack', slackOAuthRouter);

app.get('/api/integrations/status', (req, res) => {
  res.json({
    notionConfigured: Boolean(process.env.NOTION_API_KEY && process.env.NOTION_DATABASE_ID),
    jiraConfigured: Boolean(
      process.env.JIRA_DOMAIN &&
        process.env.JIRA_EMAIL &&
        process.env.JIRA_API_TOKEN &&
        process.env.JIRA_PROJECT_KEY
    ),
    slackConfigured: Boolean(process.env.SLACK_WEBHOOK_URL),
    slackOAuthConfigured: Boolean(
      (process.env.SLACK_CLIENT_ID || process.env.AUTH_SLACK_ID) &&
        (process.env.SLACK_CLIENT_SECRET || process.env.AUTH_SLACK_SECRET)
    ),
  });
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
    } catch {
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
    const result = await pushToNotion({ title, content, apiKey, databaseId });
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
    const result = await pushToJira({ title, content, domain, email, apiToken, projectKey });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to push to Jira';
    console.error('[POST /api/integrations/jira/push] Error:', message);
    res.status(500).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`[Logit Server] Listening on http://localhost:${PORT}`);
  console.log(`[Logit Server] Configured AI Provider: ${process.env.AI_PROVIDER || 'gemini'}`);
});
