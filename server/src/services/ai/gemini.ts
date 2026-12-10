import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from '@google/generative-ai';
import type {
  AIProvider,
  StandupResult,
} from './types.js';
import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
} from '../../contracts/index.js';

const SYSTEM_PROMPT = `You are Logit, an intelligent standup copilot and work evidence synthesizer for tired engineers and busy professionals.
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

const REVIEW_SYSTEM_PROMPT = `You are Logit, an executive engineering mentor and talent coach.
You are given a chronological record of an engineer's daily accomplishments and proof-of-work journal entries.
Synthesize this into a high-impact, career-advancing Performance Review and Brag Document.
Focus on concrete business and technical value, system architecture, operational reliability, and initiative.

Return ONLY valid JSON with this exact schema:
{
  "executiveSummary": string,
  "impactBreakdown": [
    {
      "category": string,
      "highlights": string[]
    }
  ],
  "skillsDemonstrated": string[],
  "fullMarkdown": string
}`;

const CAPTURE_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    statusUpdate: { type: SchemaType.STRING },
    accomplishments: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    blockers: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    todos: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING },
          due_date: { type: SchemaType.STRING },
        },
        required: ['title'],
      },
    },
  },
  required: ['statusUpdate', 'accomplishments', 'blockers', 'todos'],
};

const REVIEW_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    executiveSummary: { type: SchemaType.STRING },
    impactBreakdown: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          category: { type: SchemaType.STRING },
          highlights: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
          },
        },
        required: ['category', 'highlights'],
      },
    },
    skillsDemonstrated: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    fullMarkdown: { type: SchemaType.STRING },
  },
  required: ['executiveSummary', 'impactBreakdown', 'skillsDemonstrated', 'fullMarkdown'],
};

export class GeminiProvider implements AIProvider {
  name = 'Google Gemini';
  private apiKey: string;
  private modelName: string;

  constructor(apiKey: string, modelName: string = 'gemini-2.5-flash') {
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
        responseSchema: CAPTURE_RESPONSE_SCHEMA,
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

  async generateReview(
    logs: Partial<WorkLogDTO>[],
    timeframe: ReviewTimeframe,
    format: ReviewFormat = 'executive_appraisal'
  ): Promise<GenerateReviewResponse> {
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
        responseSchema: REVIEW_RESPONSE_SCHEMA,
        temperature: 0.4,
      },
    });

    const formattedLogs = logs
      .map(
        (l, i) =>
          `Entry ${i + 1} (${l.logDate || 'Unknown Date'}):\n- Accomplishments: ${(l.accomplishments || []).join('; ')}\n- Blockers: ${(l.blockers || []).join('; ')}`
      )
      .join('\n\n');

    const prompt = `${REVIEW_SYSTEM_PROMPT}

Target Timeframe: ${timeframe}
Desired Output Format: ${format}

WORK JOURNAL ENTRIES (${logs.length} Total):
"""
${formattedLogs || 'No specific past entries.'}
"""`;

    const result = await model.generateContent(prompt);
    const textResponse = result.response.text();

    if (!textResponse) {
      throw new Error('Gemini returned an empty response for performance review.');
    }

    try {
      const parsed = JSON.parse(textResponse);
      return {
        timeframe,
        totalLogsAnalyzed: logs.length,
        executiveSummary: parsed.executiveSummary || 'Consistently delivered robust engineering value.',
        impactBreakdown: Array.isArray(parsed.impactBreakdown) ? parsed.impactBreakdown : [],
        skillsDemonstrated: Array.isArray(parsed.skillsDemonstrated) ? parsed.skillsDemonstrated : [],
        fullMarkdown: parsed.fullMarkdown || `# Performance Review\n\n${parsed.executiveSummary}`,
      };
    } catch (parseErr) {
      throw new Error(`Failed to parse Gemini review output: ${(parseErr as Error).message}`);
    }
  }
}
