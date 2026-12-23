import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from '@google/generative-ai';
import type {
  AIProvider,
  StandupResult,
  ReviewDateRange,
} from './types.js';
import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
  StandupFormat,
} from '../../contracts/index.js';

const FORMAT_INSTRUCTIONS: Record<StandupFormat, string> = {
  concise_slack:
    'Format "statusUpdate" as a tight, scannable Slack standup with short bold headings (**Done**, **Next**, **Blockers**) and punchy one-line bullets. No fluff.',
  detailed_manager:
    'Format "statusUpdate" as a structured manager/executive update with clear sections (**Summary**, **Key Accomplishments & Impact**, **Risks & Blockers**, **Planned Next Steps**) highlighting outcomes and context.',
  jira_comment:
    'Format "statusUpdate" as a technical Jira/Linear ticket comment with **Progress**, **Technical Notes**, **Blockers**, and **Next Actions** in crisp engineering prose.',
};

const SYSTEM_PROMPT = `You are SEKH, a calm, accurate work documentation assistant for busy professionals across all industries.
A user has submitted their raw, end-of-day work notes.
Your job is to transform this strictly into:
1. "statusUpdate": A crisp, professional daily update formatted in clean Markdown (Accomplishments, Obstacles, Next Steps).
2. "accomplishments": An array of concrete wins and deliverables explicitly mentioned in the user's notes.
3. "blockers": An array of unresolved obstacles or dependencies explicitly mentioned.
4. "todos": An array of actionable next steps mentioned by the user, with optional "due_date" (YYYY-MM-DD).

CRITICAL: Never invent accomplishments, metrics, projects, or tasks that are not in the user's notes.

Return ONLY valid JSON with this exact schema:
{
  "statusUpdate": string,
  "accomplishments": string[],
  "blockers": string[],
  "todos": [
    { "title": string, "due_date": string }
  ]
}`;

const TIMEFRAME_LABELS: Record<ReviewTimeframe, string> = {
  '1_week': 'Past 1 week (7 days)',
  '1_month': 'Past 1 month',
  '3_months': 'Past 3 months',
  '6_months': 'Past 6 months',
  '1_year': 'Past 1 year',
  all: 'All logged history',
  custom: 'Custom date range',
};

const REVIEW_FORMAT_GUIDES: Record<ReviewFormat, string> = {
  executive_appraisal:
    'Write a structured Performance Review with an Executive Summary, Key Achievements & Contributions, Challenges & Solutions, and Next Steps / Development Areas.',
  promotion_packet:
    'Write a Promotion Evidence Dossier highlighting ownership, sustained impact, complexity resolved, and readiness for broader scope — grounded strictly in logged entries.',
  resume_brag_sheet:
    'Write crisp, action-oriented Resume Achievements / Brag Sheet bullets grouped by theme. Only include metrics or numbers explicitly stated in the logs.',
  standup_summary:
    'Write a clean chronological Standup Summary rolling up key deliverables completed, recurring obstacles, and active next steps for stakeholders.',
  activity_overview:
    'Write a balanced General Activity Overview summarizing themes of work, total documented outcomes, and focus areas across the selected period.',
  recommendation_letter:
    'Write a formal professional summary suitable for a recommendation or reference letter, citing only verified deliverables from the logs.',
};

const REVIEW_SYSTEM_PROMPT = `You are SEKH, a professional work documentation synthesizer for professionals across all industries.
You are given a chronological record of a user's documented daily work journal entries.
Synthesize this into a clear, polished professional report matching the requested format.

CRITICAL GROUNDING RULE:
- ONLY cite accomplishments, deliverables, metrics, challenges, and skills explicitly supported by the provided journal entries.
- NEVER invent numbers, percentages, projects, or claims that are not present in the logs.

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

  constructor(apiKey: string, modelName: string = 'gemini-3.5-flash-lite') {
    this.apiKey = apiKey;
    this.modelName = modelName;
  }

  private async runWithRetry<T>(
    genAI: GoogleGenerativeAI,
    generationConfig: Record<string, unknown>,
    fn: (model: ReturnType<GoogleGenerativeAI['getGenerativeModel']>) => Promise<T>
  ): Promise<T> {
    const fallbackModel =
      this.modelName === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash' : 'gemini-3.5-flash-lite';
    const attempts = [this.modelName, this.modelName, fallbackModel];
    let lastError: unknown;

    for (let i = 0; i < attempts.length; i++) {
      const targetModel = attempts[i];
      try {
        const model = genAI.getGenerativeModel({
          model: targetModel,
          generationConfig: generationConfig as any,
        });
        return await fn(model);
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        const isTransient =
          msg.includes('503') ||
          msg.includes('high demand') ||
          msg.includes('overloaded') ||
          msg.includes('429');
        if (!isTransient || i === attempts.length - 1) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 1200 * (i + 1)));
      }
    }
    throw lastError;
  }

  async processBraindump(
    rawText: string,
    format: StandupFormat = 'concise_slack'
  ): Promise<StandupResult> {
    if (!this.apiKey) {
      throw new Error(
        'Gemini API key is missing. Set GEMINI_API_KEY or AI_API_KEY in your server/.env file.'
      );
    }

    const genAI = new GoogleGenerativeAI(this.apiKey);
    const formatGuide = FORMAT_INSTRUCTIONS[format] || FORMAT_INSTRUCTIONS.concise_slack;
    const prompt = `${SYSTEM_PROMPT}\n\nSTYLE INSTRUCTION:\n${formatGuide}\n\nUSER BRAINDUMP:\n"""\n${rawText}\n"""`;
    const result = await this.runWithRetry(
      genAI,
      {
        responseMimeType: 'application/json',
        responseSchema: CAPTURE_RESPONSE_SCHEMA,
        temperature: 0.3,
      },
      (model) => model.generateContent(prompt)
    );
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

  async transcribeAudio(audioBase64: string, mimeType: string): Promise<string> {
    if (!this.apiKey) {
      throw new Error(
        'Gemini API key is missing. Set GEMINI_API_KEY or AI_API_KEY in your server/.env file.'
      );
    }

    const genAI = new GoogleGenerativeAI(this.apiKey);
    const result = await this.runWithRetry(
      genAI,
      { temperature: 0.1 },
      (model) =>
        model.generateContent([
          {
            text: 'Transcribe this spoken work update accurately into clean, punctuated text. Preserve technical terms, ticket keys, numbers, and names. Remove filler words like "um" or "uh". Return ONLY the plain transcript text with no preamble or commentary.',
          },
          {
            inlineData: {
              mimeType: mimeType || 'audio/webm',
              data: audioBase64,
            },
          },
        ])
    );

    const transcript = result.response.text()?.trim() || '';
    if (!transcript) {
      throw new Error('Could not detect any speech in the recording. Please try again.');
    }
    return transcript;
  }

  async generateReview(
    logs: Partial<WorkLogDTO>[],
    timeframe: ReviewTimeframe,
    format: ReviewFormat = 'executive_appraisal',
    range?: ReviewDateRange
  ): Promise<GenerateReviewResponse> {
    if (!this.apiKey) {
      throw new Error(
        'Gemini API key is missing. Set GEMINI_API_KEY or AI_API_KEY in your server/.env file.'
      );
    }

    const genAI = new GoogleGenerativeAI(this.apiKey);
    const formattedLogs = logs
      .map(
        (l, i) =>
          `Entry ${i + 1} (${l.logDate || 'Unknown Date'}):\n- Accomplishments: ${(l.accomplishments || []).join('; ') || 'None'}\n- Obstacles: ${(l.blockers || []).join('; ') || 'None'}\n- Next Steps: ${(l.nextSteps || []).map((n) => n.title).join('; ') || 'None'}\n- Raw Note: ${l.rawText || ''}`
      )
      .join('\n\n');

    const formatGuide =
      REVIEW_FORMAT_GUIDES[format] || REVIEW_FORMAT_GUIDES.executive_appraisal;

    const timeframeText =
      range?.rangeLabel ||
      (range?.startDate && range?.endDate
        ? `${range.startDate} to ${range.endDate}`
        : TIMEFRAME_LABELS[timeframe] || timeframe);

    const prompt = `${REVIEW_SYSTEM_PROMPT}

Target Timeframe: ${timeframeText}
Desired Output Format: ${format}
Format Instruction: ${formatGuide}

WORK JOURNAL ENTRIES (${logs.length} Total):
"""
${formattedLogs || 'No specific past entries.'}
"""`;

    const result = await this.runWithRetry(
      genAI,
      {
        responseMimeType: 'application/json',
        responseSchema: REVIEW_RESPONSE_SCHEMA,
        temperature: 0.4,
      },
      (model) => model.generateContent(prompt)
    );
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
        startDate: range?.startDate,
        endDate: range?.endDate,
        rangeLabel: range?.rangeLabel,
      };
    } catch (parseErr) {
      throw new Error(`Failed to parse Gemini review output: ${(parseErr as Error).message}`);
    }
  }
}
