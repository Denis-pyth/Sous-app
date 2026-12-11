import crypto from 'crypto';

function getStateSecret(): string {
  return process.env.AUTH_SECRET || 'development_secret_change_in_production';
}

export function getClientOrigin(): string {
  return (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim();
}

export function signOAuthState(payload: { userId: string; ts: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(state: string): { userId: string; ts: number } | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    // Valid for 15 minutes
    if (typeof parsed.userId !== 'string' || Date.now() - parsed.ts > 15 * 60 * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
