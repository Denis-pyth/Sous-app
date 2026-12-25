import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Download, ArrowRight, Loader2, Mail, AlertCircle } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { useAuth } from '../hooks/useAuth';
import {
  GUEST_ACTIVE_MS_KEY,
  GUEST_LAST_NUDGE_ACTIVE_MS_KEY,
  LEGACY_GUEST_FIRST_SEEN_KEY,
  LEGACY_GUEST_LAST_NUDGE_KEY,
  JOURNAL_STORAGE_KEY,
} from '../lib/guestSync';
import {
  buildJournalMarkdown,
  exportAsMarkdown,
  exportAsPdf,
} from '../lib/exportDocument';
import type { WorkLogDTO } from '../features/journal/types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const WELCOME_DISMISSED_SESSION_KEY = 'sekh_welcome_dismissed';

const TICK_INTERVAL_MS = 15 * 1000; // 15 seconds
const IDLE_CUTOFF_MS = 2 * 60 * 1000; // stop counting after 2 min of no interaction
const FIRST_NUDGE_MS = 10 * 60 * 1000; // 10 minutes active
const REPEAT_NUDGE_MS = 15 * 60 * 1000; // repeat every 15 active minutes after dismissal
const HARD_GATE_MS = 3 * 60 * 60 * 1000; // 3 hours active

const EXCLUDED_PATHS = new Set(['/auth', '/login', '/privacy', '/terms']);

type NudgeMode = 'none' | 'welcome' | 'soft' | 'gate';

interface ProvidersAvailability {
  google: boolean;
  github: boolean;
  emailMagicLink: boolean;
}

function readNumber(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeNumber(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(Math.max(0, Math.round(value))));
  } catch {
    // ignore storage errors
  }
}

function isWelcomeDismissedForSession(): boolean {
  try {
    return sessionStorage.getItem(WELCOME_DISMISSED_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markWelcomeDismissedForSession(): void {
  try {
    sessionStorage.setItem(WELCOME_DISMISSED_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

function clearLegacyWallClockKeys(): void {
  try {
    localStorage.removeItem(LEGACY_GUEST_FIRST_SEEN_KEY);
    localStorage.removeItem(LEGACY_GUEST_LAST_NUDGE_KEY);
  } catch {
    // ignore
  }
}

export function GuestSignInNudge() {
  const { isAuthenticated, loading, signInWithProvider } = useAuth();
  const location = useLocation();
  const isExcludedRoute = EXCLUDED_PATHS.has(location.pathname);

  const [mode, setMode] = useState<NudgeMode>('none');
  const [providers, setProviders] = useState<ProvidersAvailability | null>(null);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'github' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const lastInteractionRef = useRef<number>(Date.now());

  const evaluateThreshold = useCallback((activeMs: number, allowWelcome: boolean) => {
    if (activeMs >= HARD_GATE_MS) {
      setMode('gate');
      return;
    }

    if (activeMs >= FIRST_NUDGE_MS) {
      const lastNudgeActiveMs = readNumber(GUEST_LAST_NUDGE_ACTIVE_MS_KEY);
      if (lastNudgeActiveMs === 0 || activeMs - lastNudgeActiveMs >= REPEAT_NUDGE_MS) {
        setMode('soft');
        return;
      }
    }

    if (allowWelcome && !isWelcomeDismissedForSession()) {
      setMode('welcome');
    }
  }, []);

  // Fetch configured sign-in providers once for guests so inline OAuth buttons work immediately
  useEffect(() => {
    if (loading || isAuthenticated || isExcludedRoute || providers) return;
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/auth-meta/providers`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setProviders(data);
      })
      .catch(() => {
        // Fallback link to /auth remains available when server is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, [loading, isAuthenticated, isExcludedRoute, providers]);

  useEffect(() => {
    clearLegacyWallClockKeys();

    if (loading || isAuthenticated || isExcludedRoute) {
      setMode('none');
      return;
    }

    lastInteractionRef.current = Date.now();
    evaluateThreshold(readNumber(GUEST_ACTIVE_MS_KEY), true);

    const recordInteraction = () => {
      lastInteractionRef.current = Date.now();
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'input',
      'scroll',
      'touchstart',
    ];
    for (const evt of events) {
      window.addEventListener(evt, recordInteraction, { passive: true });
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastInteractionRef.current > IDLE_CUTOFF_MS) return;

      const nextActiveMs = readNumber(GUEST_ACTIVE_MS_KEY) + TICK_INTERVAL_MS;
      writeNumber(GUEST_ACTIVE_MS_KEY, nextActiveMs);
      evaluateThreshold(nextActiveMs, false);
    }, TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      for (const evt of events) {
        window.removeEventListener(evt, recordInteraction);
      }
    };
  }, [evaluateThreshold, loading, isAuthenticated, isExcludedRoute]);

  const handleDismiss = () => {
    if (mode === 'gate') return;
    setAuthError(null);
    markWelcomeDismissedForSession();
    if (mode === 'soft') {
      writeNumber(GUEST_LAST_NUDGE_ACTIVE_MS_KEY, readNumber(GUEST_ACTIVE_MS_KEY));
    }
    setMode('none');
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    setAuthError(null);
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

  const readLocalJournal = (): WorkLogDTO[] => {
    try {
      const jRaw = localStorage.getItem(JOURNAL_STORAGE_KEY);
      const parsed = jRaw ? JSON.parse(jRaw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const handleDownloadPdf = () => {
    const journal = readLocalJournal();
    exportAsPdf({
      title: 'Work Journal',
      subtitle: `${journal.length} documented ${journal.length === 1 ? 'entry' : 'entries'}`,
      markdown: buildJournalMarkdown(journal),
    });
  };

  const handleDownloadMarkdown = () => {
    const journal = readLocalJournal();
    exportAsMarkdown(
      `sekh-work-journal-${new Date().toISOString().split('T')[0]}.md`,
      buildJournalMarkdown(journal)
    );
  };

  if (mode === 'none' || isAuthenticated || loading || isExcludedRoute) {
    return null;
  }

  const isGate = mode === 'gate';
  const isWelcome = mode === 'welcome';
  const showGoogle = providers?.google ?? false;
  const showGithub = providers?.github ?? false;
  const hasInlineOAuth = showGoogle || showGithub;

  const title = isGate
    ? 'Sign in free to keep going'
    : isWelcome
    ? 'Your work. Documented.'
    : 'Keep your work synced & backed up';

  const description = isGate
    ? 'You have been actively using SEKH as a guest for over 3 hours. Sign in free to sync your local journal across devices and unlock higher AI limits.'
    : isWelcome
    ? 'Sign in free to sync your journal across devices, connect Slack, Notion, Jira & Calendar, and unlock higher AI limits.'
    : "You've been working in local-only Guest mode. Sign in free so your entries and reminders stay synced across devices.";

  return (
    <ModalDialog
      isOpen={true}
      onClose={handleDismiss}
      lightDismiss={!isGate}
      preventClose={isGate}
      title={title}
      description={description}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-2.5">
        {authError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-[8px] bg-danger-bg border border-danger/25 text-[12.5px] text-danger"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        {showGoogle && (
          <button
            type="button"
            onClick={() => handleOAuth('google')}
            disabled={oauthLoading !== null}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[14px] font-semibold transition-colors disabled:opacity-60 cursor-pointer"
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
            disabled={oauthLoading !== null}
            className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-[8px] text-[14px] transition-colors disabled:opacity-60 cursor-pointer ${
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

        <Link
          to="/auth"
          onClick={() => {
            if (!isGate) {
              markWelcomeDismissedForSession();
              if (mode === 'soft') {
                writeNumber(GUEST_LAST_NUDGE_ACTIVE_MS_KEY, readNumber(GUEST_ACTIVE_MS_KEY));
              }
              setMode('none');
            }
          }}
          className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] text-[13.5px] transition-colors ${
            hasInlineOAuth
              ? 'border border-line bg-surface hover:bg-surface-2 text-ink font-medium'
              : 'bg-cta-bg hover:bg-accent-hover text-cta-fg font-semibold'
          }`}
        >
          {hasInlineOAuth ? (
            <>
              <Mail className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Use email link instead</span>
              <ArrowRight className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>Sign in free</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </Link>

        {isGate ? (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-ink text-[13px] font-medium transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Download my journal (PDF)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="w-full py-1.5 text-[12.5px] text-ink-muted hover:text-ink underline transition-colors cursor-pointer"
            >
              Export Markdown (.md)
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full min-h-[42px] px-4 py-2 rounded-[8px] text-[13px] font-medium text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
          >
            Continue as guest
          </button>
        )}

        <p className="pt-2 border-t border-line-subtle text-center text-[11.5px] text-ink-muted">
          <Link
            to="/privacy"
            onClick={() => {
              if (!isGate) handleDismiss();
            }}
            className="hover:text-ink underline"
          >
            Privacy Policy
          </Link>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <Link
            to="/terms"
            onClick={() => {
              if (!isGate) handleDismiss();
            }}
            className="hover:text-ink underline"
          >
            Terms of Service
          </Link>
        </p>
      </div>
    </ModalDialog>
  );
}
