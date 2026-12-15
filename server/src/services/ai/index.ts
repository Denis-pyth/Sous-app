import type { AIProvider, SupportedAIProvider } from './types.js';
import { GeminiProvider } from './gemini.js';
import { OpenAICompatibleProvider } from './openaiCompatible.js';

export * from './types.js';

export function getAIProvider(overrideProvider?: SupportedAIProvider, overrideModel?: string): AIProvider {
  const providerType = (overrideProvider || process.env.AI_PROVIDER || 'gemini').toLowerCase() as SupportedAIProvider;
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '';

  switch (providerType) {
    case 'gemini': {
      const model = overrideModel || process.env.AI_MODEL || 'gemini-3.5-flash-lite';
      return new GeminiProvider(apiKey, model);
    }

    case 'openai': {
      const model = overrideModel || process.env.AI_MODEL || 'gpt-4o-mini';
      const baseUrl = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
      return new OpenAICompatibleProvider('OpenAI', apiKey, baseUrl, model);
    }

    case 'groq': {
      const model = overrideModel || process.env.AI_MODEL || 'llama-3.3-70b-versatile';
      const baseUrl = process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1';
      return new OpenAICompatibleProvider('Groq', apiKey, baseUrl, model);
    }

    case 'deepseek': {
      const model = overrideModel || process.env.AI_MODEL || 'deepseek-chat';
      const baseUrl = process.env.AI_BASE_URL || 'https://api.deepseek.com/v1';
      return new OpenAICompatibleProvider('DeepSeek', apiKey, baseUrl, model);
    }

    case 'openrouter': {
      const model = overrideModel || process.env.AI_MODEL || 'meta-llama/llama-3.3-70b-instruct';
      const baseUrl = process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1';
      return new OpenAICompatibleProvider('OpenRouter', apiKey, baseUrl, model);
    }

    default:
      throw new Error(`Unsupported AI provider "${providerType}". Supported: gemini, openai, groq, deepseek, openrouter.`);
  }
}
