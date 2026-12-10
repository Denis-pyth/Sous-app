import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Trash2,
  ArrowRight,
  FileText,
  Pencil,
  X,
} from 'lucide-react';
import type { WorkLogDTO } from '../types';
import type { WorkLogUpdates } from '../useWorkJournal';

interface WorkLogCardProps {
  log: WorkLogDTO;
  onUpdate: (id: string, updates: WorkLogUpdates) => void;
  onDelete: (id: string) => void;
}

export function WorkLogCard({ log, onUpdate, onDelete }: WorkLogCardProps) {
  const [showStandup, setShowStandup] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editAccomplishments, setEditAccomplishments] = useState('');
  const [editBlockers, setEditBlockers] = useState('');
  const [editStandup, setEditStandup] = useState('');

  const handleStartEdit = () => {
    setEditAccomplishments(log.accomplishments.join('\n'));
    setEditBlockers((log.blockers || []).join('\n'));
    setEditStandup(log.statusUpdate);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    const accomplishments = editAccomplishments
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const blockers = editBlockers
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const statusUpdate = editStandup.trim() || log.statusUpdate;

    onUpdate(log.id, { accomplishments, blockers, statusUpdate });
    setIsEditing(false);
  };

  const handleCopyStandup = async () => {
    try {
      await navigator.clipboard.writeText(log.statusUpdate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard', err);
    }
  };

  const formattedDate = new Date(log.logDate + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="relative pl-5 sm:pl-6 pb-7 border-l border-border last:border-l-0 last:pb-2 group">
      {/* Clean timeline indicator dot */}
      <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-border ring-4 ring-background group-hover:bg-primary transition-all duration-150" />

      <div className="rounded-xl border border-border bg-surface/70 hover:bg-surface hover:border-border-hover transition-all duration-150 p-4 sm:p-5 shadow-xs">
        {/* Header: Date + Stats + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border/50">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-md bg-surface-elevated text-foreground border border-border">
              <Calendar className="w-3.5 h-3.5 text-foreground-muted" />
              {formattedDate}
            </span>
            <span className="text-[11px] font-mono text-foreground-muted">
              {log.accomplishments.length} item{log.accomplishments.length === 1 ? '' : 's'} logged
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowStandup(!showStandup)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-surface-elevated hover:bg-surface-elevated/80 text-foreground-muted hover:text-foreground border border-border transition-colors cursor-pointer"
              title="Toggle formatted update"
            >
              <FileText className="w-3.5 h-3.5 text-foreground-muted" />
              <span>{showStandup ? 'Hide Formatted' : 'View Formatted'}</span>
              {showStandup ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            <button
              onClick={isEditing ? () => setIsEditing(false) : handleStartEdit}
              className="p-1.5 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
              title={isEditing ? 'Cancel edit' : 'Edit log entry'}
            >
              {isEditing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => onDelete(log.id)}
              className="p-1.5 rounded-md text-foreground-muted hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
              title="Delete log entry"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Inline Edit Mode */}
        {isEditing ? (
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-foreground-muted mb-1">
                Accomplishments (one per line)
              </label>
              <textarea
                value={editAccomplishments}
                onChange={(e) => setEditAccomplishments(e.target.value)}
                rows={4}
                className="w-full rounded-lg bg-background border border-border p-2.5 text-xs text-foreground focus:outline-hidden focus:border-primary resize-y"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-foreground-muted mb-1">
                Blockers (one per line)
              </label>
              <textarea
                value={editBlockers}
                onChange={(e) => setEditBlockers(e.target.value)}
                rows={2}
                className="w-full rounded-lg bg-background border border-border p-2.5 text-xs text-foreground focus:outline-hidden focus:border-primary resize-y"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-foreground-muted mb-1">
                Formatted Standup Markdown
              </label>
              <textarea
                value={editStandup}
                onChange={(e) => setEditStandup(e.target.value)}
                rows={6}
                className="w-full rounded-lg bg-background border border-border p-2.5 text-xs font-mono text-foreground focus:outline-hidden focus:border-primary resize-y"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setIsEditing(false)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-foreground-muted hover:text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        ) : (
        <>
        {/* Verified Accomplishments */}
        {log.accomplishments.length > 0 && (
          <div className="space-y-2 mb-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Accomplishments & Deliverables
            </h4>
            <ul className="space-y-1.5 pl-1">
              {log.accomplishments.map((win, idx) => (
                <li
                  key={idx}
                  className="text-[13px] text-foreground leading-relaxed flex items-start gap-2"
                >
                  <span className="text-primary font-mono text-xs mt-0.5">•</span>
                  <span>{win}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Blockers / Dependencies (if any) */}
        {log.blockers && log.blockers.length > 0 && (
          <div className="space-y-1.5 mb-3 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Obstacles & Blockers
            </h4>
            <ul className="space-y-1 pl-1">
              {log.blockers.map((b, idx) => (
                <li key={idx} className="text-xs text-foreground-muted flex items-start gap-2">
                  <span className="text-amber-400 font-mono text-xs">•</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Next Steps / Queued Tasks */}
        {log.nextSteps && log.nextSteps.length > 0 && (
          <div className="pt-2 border-t border-border/40">
            <h5 className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted mb-1.5 flex items-center gap-1">
              <ArrowRight className="w-3 h-3 text-foreground-muted" />
              Next Steps Queued
            </h5>
            <div className="flex flex-wrap gap-1.5">
              {log.nextSteps.map((task, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs bg-surface-elevated text-foreground-muted border border-border"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-primary/70" />
                  {task.title}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Expandable Formatted Standup Markdown */}
        {showStandup && (
          <div className="mt-4 pt-3 border-t border-border bg-surface-elevated/40 rounded-lg p-3 relative">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
              <span className="text-xs font-semibold text-foreground-muted">Formatted Daily Summary</span>
              <button
                onClick={handleCopyStandup}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-primary/10 hover:bg-primary/20 text-primary transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="text-xs font-mono text-foreground whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
              {log.statusUpdate}
            </pre>
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
