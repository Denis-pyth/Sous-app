import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Download, ArrowRight } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { useAuth } from '../hooks/useAuth';
import {
  GUEST_FIRST_SEEN_KEY,
  GUEST_LAST_NUDGE_KEY,
  JOURNAL_STORAGE_KEY,
  REMINDERS_STORAGE_KEY,
} from '../lib/guestSync';

const NUDGE_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
const HARD_GATE_MS = 3 * 60 * 60 * 1000; // 3 hours

type NudgeMode = 'none' | 'soft' | 'gate';

function readTimestamp(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeTimestamp(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // ignore storage errors
  }
}

export function GuestSignInNudge() {
  const { isAuthenticated, loading } = useAuth();
  const [mode, setMode] = useState<NudgeMode>('none');

  const evaluate = useCallback(() => {
    if (loading || isAuthenticated) {
      setMode('none');
      return;
    }

    const now = Date.now();
    let firstSeen = readTimestamp(GUEST_FIRST_SEEN_KEY);
    if (!firstSeen) {
      firstSeen = now;
      writeTimestamp(GUEST_FIRST_SEEN_KEY, firstSeen);
      return;
    }

    const elapsed = now - firstSeen;
    if (elapsed >= HARD_GATE_MS) {
      setMode('gate');
      return;
    }

    if (elapsed >= NUDGE_INTERVAL_MS) {
      const lastNudge = readTimestamp(GUEST_LAST_NUDGE_KEY);
      if (!lastNudge || now - lastNudge >= NUDGE_INTERVAL_MS) {
        setMode('soft');
      }
    }
  }, [loading, isAuthenticated]);

  useEffect(() => {
    evaluate();
    if (loading || isAuthenticated) return;

    const timer = window.setInterval(evaluate, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [evaluate, loading, isAuthenticated]);

  const handleContinueAsGuest = () => {
    if (mode === 'gate') return;
    writeTimestamp(GUEST_LAST_NUDGE_KEY, Date.now());
    setMode('none');
  };

  const handleDownloadBackup = () => {
    let journal: unknown[] = [];
    let reminders: unknown[] = [];
    try {
      const jRaw = localStorage.getItem(JOURNAL_STORAGE_KEY);
      journal = jRaw ? JSON.parse(jRaw) : [];
    } catch {
      journal = [];
    }
    try {
      const rRaw = localStorage.getItem(REMINDERS_STORAGE_KEY);
      reminders = rRaw ? JSON.parse(rRaw) : [];
    } catch {
      reminders = [];
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      journal,
      reminders,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sekh-guest-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
          ? 'You have been using SEKH as a guest for over 3 hours. Sign in free to sync your local journal across devices and unlock higher AI limits.'
          : 'Sign in free to sync your journal across devices and unlock higher AI limits.'
      }
      maxWidthClass="w-full max-w-md"
    >
      <div className="space-y-3">
        <Link
          to="/auth"
          onClick={() => {
            if (!isGate) {
              writeTimestamp(GUEST_LAST_NUDGE_KEY, Date.now());
              setMode('none');
            }
          }}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors"
        >
          <span>Sign in free</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>

        {isGate ? (
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-foreground text-[13px] font-medium transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Download local backup (.json)</span>
          </button>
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
