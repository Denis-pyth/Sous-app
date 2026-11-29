import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AIProvider, StandupResult } from './types.js';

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

export class GeminiProvider implements AIProvider {
  name = 'Google Gemini';
  private apiKey: string;
  private modelName: string;

  constructor(apiKey: string, modelName: string = 'gemini-1.5-flash') {
    this.apiKey = apiKey;
    this.modelName = modelName;
  }

  async processBraindump(rawText: string): Promise<StandupResult> {
    if (!this.apiKey) {
      throw new Error(
        'Gemini API key is missing. Set GEMINI_API_KEY or AI_API_KEY in your server/.env file.'
      );
    }

    const genAI = new GoogleGenerativeAI(this.apiKey);
    const model = genAI.getGenerativeModel({
      model: this.modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });

    const prompt = `${SYSTEM_PROMPT}\n\nUSER BRAINDUMP:\n"""\n${rawText}\n"""`;
    const result = await model.generateContent(prompt);
    const textResponse = result.response.text();

    if (!textResponse) {
      throw new Error('Gemini returned an empty response.');
    }

    try {
      const parsed = JSON.parse(textResponse);
      return {
        statusUpdate: parsed.statusUpdate || '',
        accomplishments: Array.isArray(parsed.accomplishments) ? parsed.accomplishments : [],
        blockers: Array.isArray(parsed.blockers) ? parsed.blockers : [],
        todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      };
    } catch (parseErr) {
      throw new Error(`Failed to parse Gemini response as JSON: ${(parseErr as Error).message}`);
    }
  }
}
