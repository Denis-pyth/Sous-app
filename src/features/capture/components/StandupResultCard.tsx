import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, FileText, Briefcase, ExternalLink, Pencil, Send } from 'lucide-react';

interface StandupResultCardProps {
  statusUpdate: string;
  onStatusUpdateChange?: (next: string) => void;
  onPushToSlack?: () => void;
  onPushToNotion: () => void;
  onPushToJira: () => void;
  isPushingSlack?: boolean;
  isSlackDone?: boolean;
  slackError?: string | null;
  isPushingNotion: boolean;
  isNotionDone: boolean;
  notionError?: string | null;
  notionUrl?: string | null;
  isPushingJira: boolean;
  isJiraDone: boolean;
  jiraError?: string | null;
  jiraUrl?: string | null;
  jiraIssueKey?: string | null;
}

export function StandupResultCard({
  statusUpdate,
  onStatusUpdateChange,
  onPushToSlack,
  onPushToNotion,
  onPushToJira,
  isPushingSlack,
  isSlackDone,
  slackError,
  isPushingNotion,
  isNotionDone,
  notionError,
  notionUrl,
  isPushingJira,
  isJiraDone,
  jiraError,
  jiraUrl,
  jiraIssueKey,
}: StandupResultCardProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(statusUpdate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Failed to copy to clipboard', e);
    }
  };

  return (
    <div className="rounded-xl bg-surface border border-border overflow-hidden shadow-xs transition-all">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-surface-elevated/40 border-b border-border">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          <span className="text-[13px] font-semibold text-foreground">
            Formatted Daily Standup
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onStatusUpdateChange && (
            <button
              onClick={() => setIsEditing((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                isEditing
                  ? 'bg-primary/15 border-primary/40 text-primary'
                  : 'bg-surface border-border hover:bg-surface-elevated text-foreground-muted hover:text-foreground'
              }`}
              title={isEditing ? 'Finish editing standup' : 'Edit standup before copying'}
            >
              <Pencil className="w-3 h-3" />
              <span>{isEditing ? 'Done' : 'Edit'}</span>
            </button>
          )}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-xs font-medium text-foreground transition-all active:scale-95 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-foreground-muted" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Content Body */}
      <div className="p-4">
        {isEditing && onStatusUpdateChange ? (
          <textarea
            value={statusUpdate}
            onChange={(e) => onStatusUpdateChange(e.target.value)}
            rows={10}
            className="w-full rounded-lg bg-background border border-border p-3 text-[13px] font-mono leading-relaxed text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary resize-y"
          />
        ) : (
          <div className="text-[14px] leading-relaxed text-foreground whitespace-pre-wrap font-sans selection:bg-primary/20">
            {statusUpdate}
          </div>
        )}
      </div>

      {/* Action / Sync Bar */}
      <div className="px-4 py-3 bg-surface-elevated/20 border-t border-border flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider">
          Dispatch to workspace:
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {/* Slack Button */}
          {onPushToSlack && (
            <button
              onClick={onPushToSlack}
              disabled={isPushingSlack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-xs font-medium text-foreground-muted hover:text-foreground transition-all disabled:opacity-40 cursor-pointer"
              title="Post standup to Slack channel via Incoming Webhook"
            >
              <Send className="w-3.5 h-3.5 text-foreground-muted" />
              <span>
                {isSlackDone ? 'Posted to Slack ✓' : isPushingSlack ? 'Posting…' : 'Slack'}
              </span>
            </button>
          )}

          {/* Notion Button */}
          <button
            onClick={onPushToNotion}
            disabled={isPushingNotion}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-xs font-medium text-foreground-muted hover:text-foreground transition-all disabled:opacity-40 cursor-pointer"
            title="Push status to Notion database"
          >
            <FileText className="w-3.5 h-3.5 text-foreground-muted" />
            <span>
              {isNotionDone ? 'Pushed to Notion ✓' : isPushingNotion ? 'Pushing…' : 'Notion'}
            </span>
          </button>

          {/* Jira Button */}
          <button
            onClick={onPushToJira}
            disabled={isPushingJira}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-xs font-medium text-foreground-muted hover:text-foreground transition-all disabled:opacity-40 cursor-pointer"
            title="Create Jira task from this update"
          >
            <Briefcase className="w-3.5 h-3.5 text-foreground-muted" />
            <span>
              {isJiraDone
                ? jiraIssueKey
                  ? `Created ${jiraIssueKey} ✓`
                  : 'Created in Jira ✓'
                : isPushingJira
                ? 'Creating…'
                : 'Jira'}
            </span>
          </button>
        </div>
      </div>

      {/* Direct Links on Success */}
      {(notionUrl || jiraUrl) && (
        <div className="px-4 py-2.5 bg-emerald-500/10 border-t border-emerald-500/20 flex flex-wrap items-center gap-4 text-xs text-emerald-400">
          {notionUrl && (
            <a
              href={notionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 font-medium hover:underline"
            >
              <span>Open Notion Page</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {jiraUrl && (
            <a
              href={jiraUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 font-medium hover:underline"
            >
              <span>Open {jiraIssueKey || 'Jira Issue'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Integration Error notifications with link to Settings */}
      {(slackError || notionError || jiraError) && (
        <div className="px-4 py-2.5 bg-destructive/10 text-destructive text-xs border-t border-destructive/20 space-y-1">
          {slackError && (
            <p>
              <strong>Slack:</strong> {slackError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Configure in Settings →
              </Link>
            </p>
          )}
          {notionError && (
            <p>
              <strong>Notion:</strong> {notionError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Configure in Settings →
              </Link>
            </p>
          )}
          {jiraError && (
            <p>
              <strong>Jira:</strong> {jiraError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Configure in Settings →
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
