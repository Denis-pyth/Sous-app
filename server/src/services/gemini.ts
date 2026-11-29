import { GoogleGenerativeAI } from '@google/generative-ai';
import type { CaptureResponse } from '../contracts/index.js';

const apiKey = process.env.GEMINI_API_KEY || '';

const SYSTEM_PROMPT = `You are Sous, an intelligent standup copilot and work evidence synthesizer for tired engineers and busy professionals.
A tired worker has submitted their unstructured, end-of-day braindump.
Your job is to transform this into:
1. "statusUpdate": A crisp, professional daily standup formatted in clean Markdown (Accomplishments, Blockers, Next Steps) suitable for Slack, Teams, or Manager reports.
2. "accomplishments": An array of concrete wins and solutions solved today (Proof of Work).
3. "blockers": An array of unresolved problems or dependencies.
4. "todos": An array of actionable next tasks to do tomorrow, with optional "due_date" (YYYY-MM-DD).

Return ONLY valid JSON with this exact schema:
{
  "statusUpdate": string,
  "accomplishments": string[],
  "blockers": string[],
  "todos": [
    { "title": string, "due_date": string }
  ]
}`;

export async function processWorkBraindump(rawText: string): Promise<Omit<CaptureResponse, 'workLogId' | 'loggedAt'>> {
  if (!apiKey) {
    // Graceful demo/fallback mode if API key is not yet set
    return generateFallbackStandup(rawText);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });

    const prompt = `${SYSTEM_PROMPT}\n\nUSER BRAINDUMP:\n"""\n${rawText}\n"""`;
    const result = await model.generateContent(prompt);
    const textResponse = result.response.text();
    const parsed = JSON.parse(textResponse);

    return {
      statusUpdate: parsed.statusUpdate || '',
      accomplishments: Array.isArray(parsed.accomplishments) ? parsed.accomplishments : [],
      blockers: Array.isArray(parsed.blockers) ? parsed.blockers : [],
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
    };
  } catch (error) {
    console.error('[Gemini Service] Error processing braindump:', error);
    return generateFallbackStandup(rawText);
  }
}

/**
 * Fallback parser in case of network or missing API key during local dev
 */
function generateFallbackStandup(rawText: string): Omit<CaptureResponse, 'workLogId' | 'loggedAt'> {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const accomplishments = lines.slice(0, 3).map((l) => l.replace(/^[•\-*]\s*/, ''));
  const todos = lines.slice(3).map((l) => ({
    title: l.replace(/^[•\-*]\s*/, ''),
    due_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
  }));

  const statusUpdate = `### 🚀 What I Built & Solved Today
${accomplishments.map((a) => `• ${a}`).join('\n') || '• Completed core development tasks.'}

### 🎯 Next Steps
${todos.map((t) => `• ${t.title}`).join('\n') || '• Continue outstanding sprint tasks.'}`;

  return {
    statusUpdate,
    accomplishments,
    blockers: [],
    todos: todos.length > 0 ? todos : accomplishments.map((a) => ({ title: `Follow up on: ${a}` })),
  };
}
