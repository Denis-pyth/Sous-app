/**
 * Converts raw browser, network, HTTP, or provider error messages into calm,
 * plain-English text suitable for end users (never exposing developer jargon).
 */
export function toFriendlyError(err: unknown, fallback: string): string {
  const raw =
    typeof err === 'string'
      ? err
      : err instanceof Error
      ? err.message
      : '';

  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  const lower = trimmed.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('cannot reach backend') ||
    lower.includes('ensure server is running') ||
    lower.includes('econnrefused') ||
    lower.includes('err_connection') ||
    lower.includes('timeout')
  ) {
    return "Couldn't connect right now. Check your connection and try again.";
  }

  if (lower.includes('notallowederror') || lower.includes('permission denied')) {
    return 'Microphone access is blocked. Allow mic permission in your browser to record.';
  }

  if (
    lower.includes('unauthorized') ||
    lower.includes('session required') ||
    lower.includes('401')
  ) {
    return 'Sign in first to use this feature.';
  }

  if (
    lower.includes('unexpected token') ||
    lower.includes('syntaxerror') ||
    lower.includes('is not valid json') ||
    lower.includes('failed with status') ||
    lower.includes('transcription failed (') ||
    lower.includes('push failed (') ||
    lower.includes('not configured') ||
    lower.includes('client_id') ||
    lower.includes('client_secret') ||
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('server error') ||
    /\bhttp\s*[45]\d\d\b/i.test(trimmed) ||
    /\b[45]\d\d\b/.test(trimmed) && lower.includes('error')
  ) {
    return fallback;
  }

  // Strip accidental leading URLs or stack noise if a backend message ever gets long
  if (trimmed.length > 220 || trimmed.includes('http://localhost')) {
    return fallback;
  }

  return trimmed;
}
