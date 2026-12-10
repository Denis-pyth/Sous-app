import { ExpressAuth } from '@auth/express';
import Google from '@auth/core/providers/google';
import GitHub from '@auth/core/providers/github';
import Slack from '@auth/core/providers/slack';
import Notion from '@auth/core/providers/notion';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { db } from './db/index.js';
import type { Request, Response, NextFunction } from 'express';

// Dynamically assemble configured providers (only activate those with environment credentials)
const providers = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    })
  );
}

if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
  providers.push(
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    })
  );
}

if (process.env.AUTH_SLACK_ID && process.env.AUTH_SLACK_SECRET) {
  providers.push(
    Slack({
      clientId: process.env.AUTH_SLACK_ID,
      clientSecret: process.env.AUTH_SLACK_SECRET,
    })
  );
}

if (process.env.AUTH_NOTION_ID && process.env.AUTH_NOTION_SECRET) {
  providers.push(
    Notion({
      clientId: process.env.AUTH_NOTION_ID,
      clientSecret: process.env.AUTH_NOTION_SECRET,
      redirectUri: process.env.AUTH_NOTION_REDIRECT_URI || 'http://localhost:5000/api/auth/callback/notion',
    })
  );
}

export const authConfig = {
  adapter: DrizzleAdapter(db) as any,
  providers,
  secret: process.env.AUTH_SECRET || 'development_secret_change_in_production',
  trustHost: true,
  callbacks: {
    async session({ session, user }: { session: any; user: any }) {
      if (session.user && user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/auth/error', // Graceful redirect target when OAuth errors occur
  },
};

/**
 * Express Middleware for Auth.js with graceful error handling
 */
export function createAuthMiddleware() {
  if (providers.length === 0) {
    // Graceful fallback route when OAuth credentials are not yet configured in development
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/session' || req.path === '/api/auth/session') {
        return res.json({ user: null, providers: [] });
      }
      if (req.path === '/signout' || req.path === '/api/auth/signout') {
        return res.json({ ok: true });
      }
      if (req.path.startsWith('/signin') || req.path.startsWith('/callback') || req.path.startsWith('/api/auth/signin') || req.path.startsWith('/api/auth/callback')) {
        return res.status(503).json({
          error: 'OAuth is not yet configured. Set AUTH_GOOGLE_ID or AUTH_GITHUB_ID in server/.env.',
          configuredProviders: [],
        });
      }
      next();
    };
  }

  return ExpressAuth(authConfig as any);
}
