import type { AIProvider, StandupResult, ReviewDateRange } from './types.js';
import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
  StandupFormat,
} from '../../contracts/index.js';

const FORMAT_INSTRUCTIONS: Record<StandupFormat, string> = {
  concise_slack:
    'Format "statusUpdate" as a tight, scannable Slack standup with short bold headings (**Done**, **Next**, **Blockers**) and punchy one-line bullets.',
  detailed_manager:
    'Format "statusUpdate" as a structured manager/executive update with clear sections (**Summary**, **Key Accomplishments & Impact**, **Risks & Blockers**, **Planned Next Steps**).',
  jira_comment:
    'Format "statusUpdate" as a technical Jira/Linear ticket comment with **Progress**, **Technical Notes**, **Blockers**, and **Next Actions**.',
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

  async processBraindump(
    rawText: string,
    format: StandupFormat = 'concise_slack'
  ): Promise<StandupResult> {
    if (!this.apiKey) {
      throw new Error(
        `API key is missing for ${this.name}. Set AI_API_KEY in server/.env.`
      );
    }

    const endpoint = `${this.baseUrl}/chat/completions`;
    const formatGuide = FORMAT_INSTRUCTIONS[format] || FORMAT_INSTRUCTIONS.concise_slack;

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
          { role: 'system', content: `${SYSTEM_PROMPT}\n\nSTYLE INSTRUCTION:\n${formatGuide}` },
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

  async generateReview(
    logs: Partial<WorkLogDTO>[],
    timeframe: ReviewTimeframe,
    format: ReviewFormat = 'executive_appraisal',
    range?: ReviewDateRange
  ): Promise<GenerateReviewResponse> {
    if (!this.apiKey) {
      throw new Error(
        `API key is missing for ${this.name}. Set AI_API_KEY in server/.env.`
      );
    }

    const formattedLogs = logs
      .map(
        (l, i) =>
          `Entry ${i + 1} (${l.logDate || 'Unknown Date'}):\n- Accomplishments: ${(l.accomplishments || []).join('; ')}\n- Blockers: ${(l.blockers || []).join('; ')}`
      )
      .join('\n\n');

    const timeframeText =
      range?.rangeLabel ||
      (range?.startDate && range?.endDate
        ? `${range.startDate} to ${range.endDate}`
        : TIMEFRAME_LABELS[timeframe] || timeframe);

    const userPrompt = `Target Timeframe: ${timeframeText}\nDesired Output Format: ${format}\n\nWORK JOURNAL ENTRIES (${logs.length} Total):\n"""\n${formattedLogs}\n"""`;

    const endpoint = `${this.baseUrl}/chat/completions`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: REVIEW_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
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
      throw new Error(`${this.name} returned an empty review message.`);
    }

    try {
      const parsed = JSON.parse(content);
      return {
        timeframe,
        totalLogsAnalyzed: logs.length,
        executiveSummary: parsed.executiveSummary || 'Demonstrated consistent technical impact and problem resolution.',
        impactBreakdown: Array.isArray(parsed.impactBreakdown) ? parsed.impactBreakdown : [],
        skillsDemonstrated: Array.isArray(parsed.skillsDemonstrated) ? parsed.skillsDemonstrated : [],
        fullMarkdown: parsed.fullMarkdown || `# Performance Review\n\n${parsed.executiveSummary}`,
        startDate: range?.startDate,
        endDate: range?.endDate,
        rangeLabel: range?.rangeLabel,
      };
    } catch (parseErr) {
      throw new Error(`Failed to parse ${this.name} review response: ${(parseErr as Error).message}`);
    }
  }
}
