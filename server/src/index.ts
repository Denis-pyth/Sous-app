import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getAIProvider } from './services/ai/index.js';
import { createAuthMiddleware } from './auth.js';
import type { CaptureRequest, CaptureResponse } from './contracts/index.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true,
}));

// Auth.js routes must be mounted before body-parser json middleware for raw stream handling
app.use('/api/auth', createAuthMiddleware());

app.use(express.json());

// Health Check & active AI provider info
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    activeProvider: process.env.AI_PROVIDER || 'gemini',
    activeModel: process.env.AI_MODEL || 'gemini-1.5-flash',
    timestamp: new Date().toISOString(),
  });
});

// Work Capture & Standup Transformation
app.post('/api/capture', async (req, res) => {
  try {
    const { rawText } = req.body as CaptureRequest;

    if (!rawText || !rawText.trim()) {
      return res.status(400).json({ error: 'Please enter your work notes before processing.' });
    }

    // Initialize the configured AI provider (Gemini, OpenAI, Groq, DeepSeek, etc.)
    const provider = getAIProvider();
    const result = await provider.processBraindump(rawText.trim());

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

app.listen(PORT, () => {
  console.log(`[Sous Server] Listening on http://localhost:${PORT}`);
  console.log(`[Sous Server] Configured AI Provider: ${process.env.AI_PROVIDER || 'gemini'}`);
});
