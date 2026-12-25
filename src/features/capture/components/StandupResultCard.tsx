import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, FileText, Briefcase, ExternalLink, Pencil, Send } from 'lucide-react';
import { MarkdownDocument } from '../../../components/MarkdownDocument';
import { InlineNotice } from '../../../components/InlineNotice';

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
  onDismissErrors?: () => void;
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
  onDismissErrors,
}: StandupResultCardProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(statusUpdate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-[10px] bg-surface border border-line overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line">
        <h2 className="text-[13.5px] font-semibold text-ink">Compiled update</h2>

        <div className="flex items-center gap-1.5">
          {onStatusUpdateChange && (
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border text-[12px] font-medium transition-colors cursor-pointer ${
                isEditing
                  ? 'bg-accent-bg border-accent-border text-accent'
                  : 'bg-surface border-line hover:bg-surface-2 text-ink-secondary hover:text-ink'
              }`}
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              <span>{isEditing ? 'Done' : 'Edit'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-surface border border-line hover:bg-surface-2 text-[12px] font-medium text-ink transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-accent" aria-hidden="true" />
                <span className="text-accent">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-4">
        {isEditing && onStatusUpdateChange ? (
          <textarea
            aria-label="Edit compiled update"
            value={statusUpdate}
            onChange={(e) => onStatusUpdateChange(e.target.value)}
            rows={10}
            className="w-full rounded-[8px] bg-canvas border border-line p-3 text-[13.5px] leading-relaxed text-ink focus:border-accent resize-y"
          />
        ) : (
          <MarkdownDocument content={statusUpdate} />
        )}
      </div>

      {/* Compact Push to Workspace Row */}
      <div className="px-4 py-3 border-t border-line bg-sidebar/40 space-y-2.5">
        <p className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
          Push to workspace
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPushToNotion}
            disabled={isPushingNotion}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-surface border border-line hover:border-line-focus text-[12.5px] font-medium text-ink transition-colors disabled:opacity-40 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
            <span>
              {isNotionDone ? 'Saved' : isPushingNotion ? 'Saving…' : 'Notion'}
            </span>
          </button>

          {onPushToSlack && (
            <button
              type="button"
              onClick={onPushToSlack}
              disabled={isPushingSlack}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-surface border border-line hover:border-line-focus text-[12.5px] font-medium text-ink transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
              <span>
                {isSlackDone ? 'Posted' : isPushingSlack ? 'Posting…' : 'Slack'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onPushToJira}
            disabled={isPushingJira}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-surface border border-line hover:border-line-focus text-[12.5px] font-medium text-ink transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
            <span>
              {isJiraDone
                ? jiraIssueKey || 'Created'
                : isPushingJira
                ? 'Creating…'
                : 'Jira'}
            </span>
          </button>
        </div>
      </div>

      {(notionUrl || jiraUrl) && (
        <div className="px-4 py-2.5 bg-accent-bg border-t border-accent-border flex flex-wrap items-center gap-4 text-[12.5px] text-accent">
          {notionUrl && (
            <a
              href={notionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium hover:underline"
            >
              <span>Open Notion page</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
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
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {(slackError || notionError || jiraError) && (
        <div className="p-3 border-t border-line-subtle bg-sidebar/30">
          <InlineNotice
            tone="error"
            onDismiss={onDismissErrors}
            autoDismissMs={9000}
            message={
              <>
                {slackError && (
                  <p>
                    <strong className="font-medium text-ink">Slack:</strong> {slackError}{' '}
                    <Link to="/settings" className="text-accent font-medium hover:underline ml-1">
                      Settings →
                    </Link>
                  </p>
                )}
                {notionError && (
                  <p>
                    <strong className="font-medium text-ink">Notion:</strong> {notionError}{' '}
                    <Link to="/settings" className="text-accent font-medium hover:underline ml-1">
                      Settings →
                    </Link>
                  </p>
                )}
                {jiraError && (
                  <p>
                    <strong className="font-medium text-ink">Jira:</strong> {jiraError}{' '}
                    <Link to="/settings" className="text-accent font-medium hover:underline ml-1">
                      Settings →
                    </Link>
                  </p>
                )}
              </>
            }
          />
        </div>
      )}
    </div>
  );
}
