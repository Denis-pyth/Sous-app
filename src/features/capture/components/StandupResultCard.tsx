import { useState } from 'react';
import { Copy, Check, FileText, Briefcase, Sparkles, Share2 } from 'lucide-react';
import confetti from 'canvas-confetti';

interface StandupResultCardProps {
  statusUpdate: string;
  onPushToNotion: () => void;
  onPushToJira: () => void;
  isPushingNotion: boolean;
  isNotionDone: boolean;
  notionError?: string | null;
  isPushingJira: boolean;
  isJiraDone: boolean;
  jiraError?: string | null;
}

export function StandupResultCard({
  statusUpdate,
  onPushToNotion,
  onPushToJira,
  isPushingNotion,
  isNotionDone,
  notionError,
  isPushingJira,
  isJiraDone,
  jiraError,
}: StandupResultCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(statusUpdate);
      setCopied(true);
      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.8 },
      });
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Failed to copy to clipboard', e);
    }
  };

  return (
    <div className="rounded-2xl bg-surface border border-border overflow-hidden shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-surface-elevated/40 border-b border-border">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-[13px] font-semibold text-foreground">
            Daily Standup & Proof of Work
          </span>
        </div>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-xs font-medium text-foreground transition-all active:scale-95 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-500">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-foreground-muted" />
              <span>Copy Standup</span>
            </>
          )}
        </button>
      </div>

      {/* Content Body */}
      <div className="p-4">
        <div className="text-[14px] leading-relaxed text-foreground whitespace-pre-wrap font-sans selection:bg-primary/20">
          {statusUpdate}
        </div>
      </div>

      {/* Action / Sync Bar */}
      <div className="px-4 py-3 bg-surface-elevated/20 border-t border-border flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider">
          Sync to workspace:
        </span>

        <div className="flex items-center gap-2">
          {/* Notion Button */}
          <button
            onClick={onPushToNotion}
            disabled={isPushingNotion}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-[12px] font-medium text-foreground-muted hover:text-foreground transition-all disabled:opacity-40 cursor-pointer"
            title="Push status to Notion workspace"
          >
            <FileText className="w-3.5 h-3.5 text-foreground-muted" />
            <span>
              {isNotionDone ? 'Pushed ✓' : isPushingNotion ? 'Pushing…' : 'Notion'}
            </span>
          </button>

          {/* Jira Button */}
          <button
            onClick={onPushToJira}
            disabled={isPushingJira}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-[12px] font-medium text-foreground-muted hover:text-foreground transition-all disabled:opacity-40 cursor-pointer"
            title="Create or update Jira issues"
          >
            <Briefcase className="w-3.5 h-3.5 text-foreground-muted" />
            <span>
              {isJiraDone ? 'Pushed ✓' : isPushingJira ? 'Pushing…' : 'Jira'}
            </span>
          </button>
        </div>
      </div>

      {/* Integration Error notifications if any */}
      {(notionError || jiraError) && (
        <div className="px-4 py-2 bg-destructive/10 text-destructive text-xs border-t border-destructive/20">
          {notionError && <p>Notion Error: {notionError}</p>}
          {jiraError && <p>Jira Error: {jiraError}</p>}
        </div>
      )}
    </div>
  );
}
