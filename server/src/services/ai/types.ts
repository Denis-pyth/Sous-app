import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
  StandupFormat,
} from '../../contracts/index.js';

export interface StandupResult {
  statusUpdate: string;
  accomplishments: string[];
  blockers: string[];
  todos: {
    title: string;
    due_date?: string;
  }[];
}

export interface ReviewDateRange {
  startDate?: string;
  endDate?: string;
  rangeLabel?: string;
}

export interface AIProvider {
  name: string;
  processBraindump(rawText: string, format?: StandupFormat): Promise<StandupResult>;
  transcribeAudio?(audioBase64: string, mimeType: string): Promise<string>;
  generateReview(
    logs: Partial<WorkLogDTO>[],
    timeframe: ReviewTimeframe,
    format?: ReviewFormat,
    range?: ReviewDateRange
  ): Promise<GenerateReviewResponse>;
}

export type SupportedAIProvider = 'gemini' | 'openai' | 'groq' | 'deepseek' | 'openrouter';
