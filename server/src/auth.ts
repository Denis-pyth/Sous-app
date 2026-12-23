import { ExpressAuth } from '@auth/express';
import Google from '@auth/core/providers/google';
import GitHub from '@auth/core/providers/github';
import Slack from '@auth/core/providers/slack';
import Notion from '@auth/core/providers/notion';
import Resend from '@auth/core/providers/resend';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { db } from './db/index.js';
import { users, accounts, sessions, verificationTokens } from './db/schema.js';
import type { Request, Response, NextFunction } from 'express';

const googleId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET;

const githubId = process.env.AUTH_GITHUB_ID || process.env.GITHUB_CLIENT_ID;
const githubSecret = process.env.AUTH_GITHUB_SECRET || process.env.GITHUB_CLIENT_SECRET;

const slackId = process.env.AUTH_SLACK_ID;
const slackSecret = process.env.AUTH_SLACK_SECRET;

const notionId = process.env.AUTH_NOTION_ID;
const notionSecret = process.env.AUTH_NOTION_SECRET;

const resendApiKey = process.env.RESEND_API_KEY || process.env.AUTH_RESEND_KEY;
const emailFrom = process.env.AUTH_EMAIL_FROM?.trim();

if (resendApiKey && !emailFrom) {
  console.warn(
    '[SEKH Auth] RESEND_API_KEY is set without AUTH_EMAIL_FROM — email magic-link sign-in is disabled.'
  );
}

const allowedOrigins = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const primaryClientOrigin = allowedOrigins[0] || 'http://localhost:5173';

export interface ConfiguredAuthProviders {
  google: boolean;
  github: boolean;
  emailMagicLink: boolean;
}

export function getConfiguredAuthProviders(): ConfiguredAuthProviders {
  return {
    google: Boolean(googleId && googleSecret),
    github: Boolean(githubId && githubSecret),
    emailMagicLink: Boolean(resendApiKey && emailFrom),
  };
}

function getSharedRootDomain(hostA: string, hostB: string): string | null {
  const cleanA = hostA.toLowerCase();
  const cleanB = hostB.toLowerCase();
  if (cleanA === cleanB) return null;

  const partsA = cleanA.split('.').reverse();
  const partsB = cleanB.split('.').reverse();
  const common: string[] = [];
  for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
    if (partsA[i] === partsB[i]) {
      common.push(partsA[i]);
    } else {
      break;
    }
  }
  if (common.length < 2) return null;
  const root = common.reverse().join('.');
  // Never set broad cookies on multi-tenant hosting suffixes
  if (
    root === 'herokuapp.com' ||
    root === 'vercel.app' ||
    root === 'onrender.com' ||
    root === 'github.io' ||
    root === 'netlify.app'
  ) {
    return null;
  }
  return `.${root}`;
}

function buildCookieConfig() {
  if (process.env.NODE_ENV !== 'production') {
    return undefined;
  }

  let authHost = '';
  let clientHost = '';
  try {
    authHost = process.env.AUTH_URL ? new URL(process.env.AUTH_URL).hostname : '';
    clientHost = new URL(primaryClientOrigin).hostname;
  } catch {
    authHost = '';
    clientHost = '';
  }

  let sameSite: 'lax' | 'none' = 'none';
  let domain: string | undefined;

  if (authHost && clientHost) {
    if (authHost.toLowerCase() === clientHost.toLowerCase()) {
      // Same exact origin (e.g. Vercel /api/* proxy)
      sameSite = 'lax';
      domain = undefined;
    } else {
      const sharedDomain = getSharedRootDomain(authHost, clientHost);
      if (sharedDomain) {
        // Same root domain / subdomain (e.g. api.sekh.app + sekh.app)
        sameSite = 'lax';
        domain = sharedDomain;
      } else {
        // Cross-site domains (e.g. herokuapp.com + sekh.app)
        sameSite = 'none';
        domain = undefined;
      }
    }
  }

  // Always use __Secure- (never __Host-) so Domain cookies remain valid when set
  const baseOptions = {
    httpOnly: true,
    sameSite,
    path: '/',
    secure: true,
    ...(domain ? { domain } : {}),
  };

  return {
    sessionToken: {
      name: '__Secure-authjs.session-token',
      options: baseOptions,
    },
    callbackUrl: {
      name: '__Secure-authjs.callback-url',
      options: { ...baseOptions, httpOnly: false },
    },
    csrfToken: {
      name: '__Secure-authjs.csrf-token',
      options: baseOptions,
    },
    pkceCodeVerifier: {
      name: '__Secure-authjs.pkce.code_verifier',
      options: baseOptions,
    },
    state: {
      name: '__Secure-authjs.state',
      options: baseOptions,
    },
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMagicLinkHtml(url: string): string {
  const safeUrl = escapeHtml(url);
  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#F8F8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#202522;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E9E5;border-radius:12px;padding:32px;">
      <tr>
        <td>
          <div style="margin-bottom:4px;">
            <img src="${escapeHtml(primaryClientOrigin)}/sekh-logo.png" width="32" height="32" alt="SEKH" style="display:inline-block;vertical-align:middle;border-radius:8px;margin-right:10px;" />
            <span style="display:inline-block;vertical-align:middle;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#14583D;">SEKH</span>
          </div>
          <div style="font-size:13px;color:#747B75;margin-bottom:24px;">Your work. Documented.</div>
          <h1 style="font-size:20px;font-weight:600;margin:0 0 12px 0;color:#202522;">Sign in to your workspace</h1>
          <p style="font-size:14px;line-height:1.6;color:#4B524D;margin:0 0 24px 0;">
            Click the button below to sign in securely. This one-time link expires in 24 hours.
          </p>
          <a href="${safeUrl}" style="display:inline-block;background-color:#14583D;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
            Sign in to SEKH
          </a>
          <p style="font-size:12px;line-height:1.5;color:#747B75;margin:24px 0 0 0;">
            If you didn&apos;t request this email, you can safely ignore it.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

// Dynamically assemble configured providers (only activate those with environment credentials)
const providers = [];

if (googleId && googleSecret) {
  providers.push(
    Google({
      clientId: googleId,
      clientSecret: googleSecret,
    })
  );
}

if (githubId && githubSecret) {
  providers.push(
    GitHub({
      clientId: githubId,
      clientSecret: githubSecret,
    })
  );
}

if (slackId && slackSecret) {
  providers.push(
    Slack({
      clientId: slackId,
      clientSecret: slackSecret,
    })
  );
}

if (notionId && notionSecret) {
  providers.push(
    Notion({
      clientId: notionId,
      clientSecret: notionSecret,
      redirectUri: process.env.AUTH_NOTION_REDIRECT_URI || 'http://localhost:5000/api/auth/callback/notion',
    })
  );
}

if (resendApiKey && emailFrom) {
  providers.push(
    Resend({
      apiKey: resendApiKey,
      from: emailFrom,
      maxAge: 24 * 60 * 60,
      async sendVerificationRequest({ identifier: to, url, provider }) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: provider.from,
            to,
            subject: 'Sign in to SEKH',
            html: buildMagicLinkHtml(url),
            text: `Sign in to SEKH\n\nUse this one-time link to sign in (expires in 24 hours):\n${url}\n\nIf you did not request this email, you can safely ignore it.`,
          }),
        });
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`Resend email delivery failed (${res.status}): ${detail}`);
        }
      },
    })
  );
}

const cookieConfig = buildCookieConfig();

export const authConfig = {
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts as any,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }) as any,
  providers,
  secret: process.env.AUTH_SECRET || 'development_secret_change_in_production',
  trustHost: true,
  ...(cookieConfig ? { cookies: cookieConfig } : {}),
  callbacks: {
    async session({ session, user }: { session: any; user: any }) {
      if (session.user && user) {
        session.user.id = user.id;
      }
      return session;
    },
    async redirect({ url, baseUrl }: { url: string; baseUrl: string }) {
      if (url.startsWith('/')) {
        return `${primaryClientOrigin}${url}`;
      }
      try {
        const target = new URL(url);
        const targetOrigin = target.origin;
        const baseOrigin = new URL(baseUrl).origin;
        if (targetOrigin === baseOrigin || allowedOrigins.includes(targetOrigin)) {
          return url;
        }
      } catch {
        // Fall back to primary client origin
      }
      return primaryClientOrigin;
    },
  },
  pages: {
    signIn: '/auth',
    error: '/auth',
  },
};

/**
 * Express Middleware for Auth.js with graceful error handling
 */
export function createAuthMiddleware() {
  if (providers.length === 0) {
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/session' || req.path === '/api/auth/session') {
        return res.json({ user: null, providers: [] });
      }
      if (req.path === '/signout' || req.path === '/api/auth/signout') {
        return res.json({ ok: true });
      }
      if (req.path === '/csrf' || req.path === '/api/auth/csrf') {
        return res.json({ csrfToken: '' });
      }
      if (
        req.path.startsWith('/signin') ||
        req.path.startsWith('/callback') ||
        req.path.startsWith('/api/auth/signin') ||
        req.path.startsWith('/api/auth/callback')
      ) {
        return res.status(503).json({
          error: 'Sign-in providers are not configured on this server yet.',
          configuredProviders: [],
        });
      }
      next();
    };
  }

  return ExpressAuth(authConfig as any);
}
