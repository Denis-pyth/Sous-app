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
}

export type SupportedAIProvider = 'gemini' | 'openai' | 'groq' | 'deepseek' | 'openrouter';
