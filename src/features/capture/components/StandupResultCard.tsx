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
    <div className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-5 py-3.5 bg-surface-subtle border-b border-border">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="font-heading text-[15px] font-semibold text-foreground">
            Generated standup
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {onStatusUpdateChange && (
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                isEditing
                  ? 'bg-primary-subtle border-primary-border text-primary'
                  : 'bg-surface border-border hover:bg-surface-elevated text-foreground-muted hover:text-foreground'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEditing ? 'Done' : 'Edit'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                <span className="text-success">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Content Body */}
      <div className="p-5">
        {isEditing && onStatusUpdateChange ? (
          <textarea
            aria-label="Edit generated standup"
            value={statusUpdate}
            onChange={(e) => onStatusUpdateChange(e.target.value)}
            rows={10}
            className="w-full rounded-lg bg-background border border-border p-3.5 text-[14px] leading-relaxed text-foreground focus:border-border-focus resize-y"
          />
        ) : (
          <div className="text-[15px] leading-relaxed text-foreground whitespace-pre-wrap max-w-[65ch]">
            {statusUpdate}
          </div>
        )}
      </div>

      {/* Workspace Dispatch Bar */}
      <div className="px-5 py-3.5 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-foreground-muted">
          Send to workspace
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {onPushToSlack && (
            <button
              type="button"
              onClick={onPushToSlack}
              disabled={isPushingSlack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>
                {isSlackDone ? 'Posted to Slack' : isPushingSlack ? 'Posting…' : 'Slack'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onPushToNotion}
            disabled={isPushingNotion}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors disabled:opacity-40 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>
              {isNotionDone ? 'Saved to Notion' : isPushingNotion ? 'Saving…' : 'Notion'}
            </span>
          </button>

          <button
            type="button"
            onClick={onPushToJira}
            disabled={isPushingJira}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>
              {isJiraDone
                ? jiraIssueKey
                  ? `Created ${jiraIssueKey}`
                  : 'Created in Jira'
                : isPushingJira
                ? 'Creating…'
                : 'Jira Cloud'}
            </span>
          </button>
        </div>
      </div>

      {/* Direct Links on Success */}
      {(notionUrl || jiraUrl) && (
        <div className="px-5 py-3 bg-success-subtle border-t border-primary-border flex flex-wrap items-center gap-4 text-[13px] text-success">
          {notionUrl && (
            <a
              href={notionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium hover:underline"
            >
              <span>Open Notion page</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
          {jiraUrl && (
            <a
              href={jiraUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium hover:underline"
            >
              <span>Open {jiraIssueKey || 'Jira issue'}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {/* Integration Error Notifications */}
      {(slackError || notionError || jiraError) && (
        <div
          role="alert"
          className="px-5 py-3 bg-destructive-muted text-destructive text-[13px] border-t border-destructive/20 space-y-1"
        >
          {slackError && (
            <p>
              <strong>Slack:</strong> {slackError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Connect in Settings →
              </Link>
            </p>
          )}
          {notionError && (
            <p>
              <strong>Notion:</strong> {notionError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Connect in Settings →
              </Link>
            </p>
          )}
          {jiraError && (
            <p>
              <strong>Jira Cloud:</strong> {jiraError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Connect in Settings →
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
