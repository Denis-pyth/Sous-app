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

export class OpenAICompatibleProvider implements AIProvider {
  name: string;
  private apiKey: string;
  private baseUrl: string;
  private modelName: string;

  constructor(
    name: string,
    apiKey: string,
    baseUrl: string,
    modelName: string
  ) {
    this.name = name;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.modelName = modelName;
  }

  async processBraindump(rawText: string): Promise<StandupResult> {
    if (!this.apiKey) {
      throw new Error(
        `API key is missing for ${this.name}. Set AI_API_KEY in server/.env.`
      );
    }

    const endpoint = `${this.baseUrl}/chat/completions`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: rawText },
        ],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(
        `${this.name} API error (${response.status}): ${errBody || response.statusText}`
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error(`${this.name} returned an empty message content.`);
    }

    try {
      const parsed = JSON.parse(content);
      return {
        statusUpdate: parsed.statusUpdate || '',
        accomplishments: Array.isArray(parsed.accomplishments) ? parsed.accomplishments : [],
        blockers: Array.isArray(parsed.blockers) ? parsed.blockers : [],
        todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      };
    } catch (parseErr) {
      throw new Error(`Failed to parse ${this.name} response as JSON: ${(parseErr as Error).message}`);
    }
  }
}
