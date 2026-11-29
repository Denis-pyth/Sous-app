import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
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

export interface AIProvider {
  name: string;
  processBraindump(rawText: string): Promise<StandupResult>;
  generateReview(
    logs: Partial<WorkLogDTO>[],
    timeframe: ReviewTimeframe,
    format?: ReviewFormat
  ): Promise<GenerateReviewResponse>;
}

export type SupportedAIProvider = 'gemini' | 'openai' | 'groq' | 'deepseek' | 'openrouter';
