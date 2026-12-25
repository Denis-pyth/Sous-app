import { useEffect, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface InlineNoticeProps {
  message: ReactNode;
  tone?: 'error' | 'success' | 'info';
  action?: ReactNode;
  onDismiss?: () => void;
  /** Auto-dismiss after ms (set 0 to disable). Defaults to 0 unless passed. */
  autoDismissMs?: number;
  className?: string;
}

/**
 * Calm, minimal, dismissible inline status notice.
 * Avoids loud glaring red slabs in favor of neutral surfaces with a subtle left accent.
 */
export function InlineNotice({
  message,
  tone = 'error',
  action,
  onDismiss,
  autoDismissMs = 0,
  className = '',
}: InlineNoticeProps) {
  useEffect(() => {
    if (!onDismiss || !autoDismissMs || autoDismissMs <= 0) return;
    const timer = window.setTimeout(onDismiss, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, autoDismissMs]);

  const containerStyle =
    tone === 'success'
      ? 'bg-accent-bg border border-accent-border text-accent'
      : tone === 'info'
      ? 'bg-surface border border-line border-l-2 border-l-accent/70 text-ink-secondary'
      : 'bg-surface border border-line border-l-2 border-l-danger/70 text-ink-secondary';

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-2.5 px-3 py-2.5 rounded-[8px] text-[12.5px] leading-snug ${containerStyle} ${className}`}
    >
      <div className="flex items-start gap-2 min-w-0 flex-1">
        {tone === 'success' ? (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent" aria-hidden="true" />
        ) : (
          <AlertCircle
            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
              tone === 'error' ? 'text-danger/80' : 'text-accent'
            }`}
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1 break-words space-y-1">{message}</div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="p-0.5 rounded-[4px] text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
