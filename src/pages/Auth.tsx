import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic,
  Layers,
  FileText,
  Shield,
  Mail,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { SekhLogo } from '../components/SekhLogo';
import { useAuth } from '../hooks/useAuth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

interface ProvidersAvailability {
  google: boolean;
  github: boolean;
  emailMagicLink: boolean;
}

const FEATURES = [
  { icon: Mic, label: 'Capture daily work by voice or text in seconds' },
  { icon: Layers, label: 'Turn raw notes into standups and next steps' },
  { icon: FileText, label: 'Generate evidence-backed career & review reports' },
];

function formatAuthCallbackError(code: string): string {
  switch (code) {
    case 'OAuthAccountNotLinked':
      return 'An account already exists with this email using a different sign-in method.';
    case 'Verification':
      return 'That sign-in link has expired or was already used. Request a new link below.';
    case 'AccessDenied':
      return 'Sign-in was cancelled or denied. Please try again.';
    default:
      return 'Could not complete sign-in. Please try again or continue in Guest mode.';
  }
}

export function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, signInWithProvider, signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'github' | null>(null);
  const [authError, setAuthError] = useState<string | null>(() => {
    const code = searchParams.get('error');
    return code ? formatAuthCallbackError(code) : null;
  });
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProvidersAvailability | null>(null);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/auth-meta/providers`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setProviders(data);
      })
      .catch(() => {
        // Backend offline — fallback notice rendered cleanly
      })
      .finally(() => {
        if (!cancelled) setLoadingProviders(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const showGoogle = providers?.google ?? false;
  const showGithub = providers?.github ?? false;
  const showEmail = providers?.emailMagicLink ?? false;
  const hasOAuth = showGoogle || showGithub;
  const hasAnyProvider = hasOAuth || showEmail;

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const showEmailError = emailTouched && email.trim().length > 0 && !isEmailValid;

  const handleOAuth = async (provider: 'google' | 'github') => {
    setAuthError(null);
    setAuthNotice(null);
    setOauthLoading(provider);
    try {
      await signInWithProvider(provider);
    } catch (err) {
      setOauthLoading(null);
      setAuthError(
        err instanceof Error
          ? err.message
          : `Could not start ${provider === 'google' ? 'Google' : 'GitHub'} sign-in.`
      );
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailTouched(true);
    setAuthError(null);
    setAuthNotice(null);

    if (!isEmailValid) {
      emailRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithEmail(email.trim());
      if (!result.ok) {
        setAuthError(
          result.error || 'Could not send a sign-in link right now. Please try again shortly.'
        );
        return;
      }
      setAuthNotice(
        result.message || `Check your inbox — we sent a sign-in link to ${email.trim()}.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-auth-form text-ink grid grid-cols-1 lg:grid-cols-2">
      {/* Left Brand Panel (Desktop 50/50 Split — hidden on mobile) */}
      <div className="hidden lg:flex flex-col justify-between p-12 xl:p-16 bg-auth-panel border-r border-line relative overflow-hidden">
        {/* Subtle matte architectural planes */}
        <svg
          aria-hidden="true"
          viewBox="0 0 720 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <path
            d="M380 0H720V340C585 300 440 165 380 0Z"
            className="fill-accent/[0.045]"
          />
          <path
            d="M0 580L320 900H0V580Z"
            className="fill-accent/[0.045]"
          />
          <line
            x1="380"
            y1="0"
            x2="720"
            y2="340"
            className="stroke-line"
            strokeWidth="1"
          />
          <line
            x1="0"
            y1="580"
            x2="320"
            y2="900"
            className="stroke-line"
            strokeWidth="1"
          />
        </svg>

        <Link to="/" aria-label="SEKH Home" className="relative z-10 w-fit">
          <SekhLogo size="lg" />
        </Link>

        <div className="relative z-10 max-w-md space-y-8 my-auto">
          <div className="space-y-3">
            <h1 className="text-[36px] font-semibold tracking-[-0.03em] leading-[1.14] text-ink">
              Make your work count.
            </h1>
            <p className="text-[15.5px] leading-relaxed">
              <strong className="font-semibold text-ink">Your work. Documented.</strong>{' '}
              <span className="text-ink-secondary">
                Turn everyday progress into a permanent record of your impact.
              </span>
            </p>
          </div>

          <ul className="divide-y divide-line border-y border-line">
            {FEATURES.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-3.5 py-3.5 text-[14px] font-medium text-ink"
              >
                <span className="w-8 h-8 rounded-[8px] bg-accent-bg border border-accent-border text-accent flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 flex items-center gap-2 text-[12.5px] text-ink-muted">
          <Shield className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
          <span>Local-first by design. Your drafts stay safe even when offline.</span>
        </p>
      </div>

      {/* Right Sign-In Form Column */}
      <div className="flex flex-col justify-center items-center px-5 py-10 sm:px-10 bg-auth-form">
        <div className="w-full max-w-[392px] space-y-6">
          {/* Mobile Compact Header (no extra tagline line so Guest mode stays above the fold) */}
          <div className="lg:hidden pb-1">
            <Link to="/" aria-label="SEKH Home" className="inline-flex">
              <SekhLogo size="md" />
            </Link>
          </div>

          <div className="space-y-1.5">
            <h1 className="lg:hidden text-[24px] font-semibold tracking-[-0.025em] text-ink">
              Sign in to SEKH
            </h1>
            <h2 className="hidden lg:block text-[24px] font-semibold tracking-[-0.025em] text-ink">
              Sign in to SEKH
            </h2>
            <p className="text-[14px] text-ink-secondary leading-relaxed">
              Sign in free to sync your work journal, reminders, and workspace integrations.
            </p>
          </div>

          {/* Status & Error Live Region */}
          <div aria-live="polite" className="space-y-2 empty:hidden">
            {authError && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-danger-bg border border-danger/25 text-[13px] text-danger">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}
            {authNotice && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-accent-bg border border-accent-border text-[13px] text-accent">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authNotice}</span>
              </div>
            )}
          </div>

          {loadingProviders ? (
            <div className="flex items-center justify-center py-8 text-[13px] text-ink-muted gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Loading sign-in options…</span>
            </div>
          ) : !hasAnyProvider ? (
            <div className="rounded-[10px] border border-line bg-surface p-4 text-[13.5px] text-ink-secondary leading-relaxed">
              Sign-in providers are not configured on this server right now. You can continue using
              SEKH locally in Guest mode.
            </div>
          ) : (
            <>
              {hasOAuth && (
                <div className="space-y-2.5">
                  {showGoogle && (
                    <button
                      type="button"
                      onClick={() => handleOAuth('google')}
                      disabled={oauthLoading !== null || submitting}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[14px] font-semibold flex items-center justify-center gap-2.5 transition-colors duration-150 disabled:opacity-60 cursor-pointer"
                    >
                      {oauthLoading === 'google' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="currentColor"
                            d="M21.8 12.23c0-.66-.06-1.3-.17-1.91H12v3.62h5.5a4.7 4.7 0 01-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.36z"
                          />
                          <path
                            fill="currentColor"
                            d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10.22 10.22 0 0012 22z"
                          />
                          <path
                            fill="currentColor"
                            d="M6.28 13.73a6.13 6.13 0 010-3.46V7.63H2.87a10.22 10.22 0 000 8.74l3.41-2.64z"
                          />
                          <path
                            fill="currentColor"
                            d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 3 14.76 2 12 2a10.22 10.22 0 00-9.13 5.63l3.41 2.64C7.09 7.86 9.34 6.06 12 6.06z"
                          />
                        </svg>
                      )}
                      <span>Continue with Google</span>
                    </button>
                  )}

                  {showGithub && (
                    <button
                      type="button"
                      onClick={() => handleOAuth('github')}
                      disabled={oauthLoading !== null || submitting}
                      className={`w-full min-h-[44px] px-4 py-2.5 rounded-[8px] text-[14px] flex items-center justify-center gap-2.5 transition-colors duration-150 disabled:opacity-60 cursor-pointer ${
                        showGoogle
                          ? 'bg-surface hover:bg-surface-2 border border-line hover:border-line-focus text-ink font-medium'
                          : 'bg-cta-bg hover:bg-accent-hover text-cta-fg font-semibold'
                      }`}
                    >
                      {oauthLoading === 'github' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                        </svg>
                      )}
                      <span>Continue with GitHub</span>
                    </button>
                  )}
                </div>
              )}

              {hasOAuth && showEmail && (
                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-line" />
                  <span className="px-3 text-[12px] text-ink-muted">or continue with email</span>
                  <div className="flex-1 border-t border-line" />
                </div>
              )}

              {showEmail && (
                <form onSubmit={handleEmailSubmit} method="POST" noValidate className="space-y-3">
                  <div className="space-y-1.5">
                    <label htmlFor="auth-email" className="block text-[13px] font-medium text-ink">
                      Work or personal email
                    </label>
                    <input
                      ref={emailRef}
                      id="auth-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="done"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                      onBlur={() => setEmailTouched(true)}
                      aria-invalid={showEmailError ? 'true' : 'false'}
                      aria-describedby={showEmailError ? 'auth-email-error' : 'auth-email-hint'}
                      placeholder="you@company.com"
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-[8px] bg-surface border text-[14px] text-ink placeholder:text-ink-muted/70 transition-colors ${
                        showEmailError
                          ? 'border-danger bg-danger-bg/50'
                          : 'border-line focus:border-accent'
                      }`}
                    />
                    {showEmailError ? (
                      <p id="auth-email-error" className="text-[12.5px] text-danger">
                        Enter an email address in the format you@company.com.
                      </p>
                    ) : (
                      <p id="auth-email-hint" className="text-[12.5px] text-ink-muted">
                        We&apos;ll send a one-time sign-in link — no password to remember.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || oauthLoading !== null}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-[8px] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50 cursor-pointer ${
                      hasOAuth
                        ? 'bg-surface hover:bg-surface-2 border border-line hover:border-line-focus text-ink'
                        : 'bg-cta-bg hover:bg-accent-hover text-cta-fg'
                    }`}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Sending link…</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-4 h-4 text-accent" aria-hidden="true" />
                        <span>Email me a sign-in link</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}

          {/* Guest Mode Escape Hatch */}
          <div className="pt-4 border-t border-line text-center space-y-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-accent transition-colors"
            >
              <span>Continue in Guest mode (local-first)</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>

            <p className="text-[11.5px] text-ink-muted leading-relaxed">
              By continuing, you agree to our{' '}
              <Link to="/terms" className="hover:text-ink underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="hover:text-ink underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
