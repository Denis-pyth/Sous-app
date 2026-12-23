import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { optionalSessionUserId } from './userContext.js';

export type AiRateLimitKind = 'transcribe' | 'capture' | 'report';

interface RequestWithOptionalAuth extends Request {
  authUserId?: string | null;
}

const attachOptionalAuth: RequestHandler = async (req, _res, next) => {
  (req as RequestWithOptionalAuth).authUserId = await optionalSessionUserId(req);
  next();
};

const authAiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${(req as RequestWithOptionalAuth).authUserId || 'unknown'}`,
  message: {
    error: "You've reached the hourly AI limit (30 requests/hour). Please try again shortly.",
    code: 'USER_RATE_LIMIT',
  },
});

function createGuestLimiter() {
  return rateLimit({
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
    limit: 3,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => `guest:${ipKeyGenerator(req.ip || 'unknown')}`,
    message: {
      error:
        "You've reached the free guest limit for today. Sign in free to unlock higher limits and cloud sync.",
      code: 'GUEST_RATE_LIMIT',
      requiresAuth: true,
    },
  });
}

const guestLimiters: Record<AiRateLimitKind, RequestHandler> = {
  transcribe: createGuestLimiter(),
  capture: createGuestLimiter(),
  report: createGuestLimiter(),
};

export function createAiRateLimit(kind: AiRateLimitKind): RequestHandler[] {
  const dispatch: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    if ((req as RequestWithOptionalAuth).authUserId) {
      return authAiLimiter(req, res, next);
    }
    return guestLimiters[kind](req, res, next);
  };
  return [attachOptionalAuth, dispatch];
}
