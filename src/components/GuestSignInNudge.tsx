import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Download, ArrowRight } from 'lucide-react';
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

const TICK_INTERVAL_MS = 15 * 1000; // 15 seconds
const IDLE_CUTOFF_MS = 2 * 60 * 1000; // stop counting after 2 min of no interaction
const NUDGE_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes active
const HARD_GATE_MS = 3 * 60 * 60 * 1000; // 3 hours active

type NudgeMode = 'none' | 'soft' | 'gate';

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

function clearLegacyWallClockKeys(): void {
  try {
    localStorage.removeItem(LEGACY_GUEST_FIRST_SEEN_KEY);
    localStorage.removeItem(LEGACY_GUEST_LAST_NUDGE_KEY);
  } catch {
    // ignore
  }
}

export function GuestSignInNudge() {
  const { isAuthenticated, loading } = useAuth();
  const [mode, setMode] = useState<NudgeMode>('none');
  const lastInteractionRef = useRef<number>(Date.now());

  const evaluateThreshold = useCallback((activeMs: number) => {
    if (activeMs >= HARD_GATE_MS) {
      setMode('gate');
      return;
    }

    if (activeMs >= NUDGE_INTERVAL_MS) {
      const lastNudgeActiveMs = readNumber(GUEST_LAST_NUDGE_ACTIVE_MS_KEY);
      if (activeMs - lastNudgeActiveMs >= NUDGE_INTERVAL_MS) {
        setMode('soft');
      }
    }
  }, []);

  useEffect(() => {
    // Clear legacy idle wall-clock timestamps so users aren't locked out by open background tabs
    clearLegacyWallClockKeys();

    if (loading || isAuthenticated) {
      setMode('none');
      return;
    }

    lastInteractionRef.current = Date.now();
    evaluateThreshold(readNumber(GUEST_ACTIVE_MS_KEY));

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
      evaluateThreshold(nextActiveMs);
    }, TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      for (const evt of events) {
        window.removeEventListener(evt, recordInteraction);
      }
    };
  }, [evaluateThreshold, loading, isAuthenticated]);

  const handleContinueAsGuest = () => {
    if (mode === 'gate') return;
    writeNumber(GUEST_LAST_NUDGE_ACTIVE_MS_KEY, readNumber(GUEST_ACTIVE_MS_KEY));
    setMode('none');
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

  if (mode === 'none' || isAuthenticated || loading) {
    return null;
  }

  const isGate = mode === 'gate';

  return (
    <ModalDialog
      isOpen={true}
      onClose={handleContinueAsGuest}
      lightDismiss={!isGate}
      preventClose={isGate}
      title={isGate ? 'Sign in free to keep going' : 'Keep your work backed up'}
      description={
        isGate
          ? 'You have been actively using SEKH as a guest for over 3 hours. Sign in free to sync your local journal across devices and unlock higher AI limits.'
          : 'Sign in free to sync your journal across devices and unlock higher AI limits.'
      }
      maxWidthClass="max-w-md"
    >
      <div className="space-y-3">
        <Link
          to="/auth"
          onClick={() => {
            if (!isGate) {
              writeNumber(GUEST_LAST_NUDGE_ACTIVE_MS_KEY, readNumber(GUEST_ACTIVE_MS_KEY));
              setMode('none');
            }
          }}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors"
        >
          <span>Sign in free</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>

        {isGate ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-foreground text-[13px] font-medium transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-primary" aria-hidden="true" />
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
            onClick={handleContinueAsGuest}
            className="w-full min-h-[44px] px-4 py-2 rounded-lg text-[13px] font-medium text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
          >
            Continue as guest
          </button>
        )}
      </div>
    </ModalDialog>
  );
}
