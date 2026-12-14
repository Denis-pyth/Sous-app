import { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Download,
  Upload,
  Cloud,
  HardDrive,
  Search,
  Mic,
  FileText,
  Copy,
  Check,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Inbox,
  ChevronDown,
} from 'lucide-react';
import { useWorkJournal, type WorkLogUpdates } from '../features/journal/useWorkJournal';
import { ModalDialog } from '../components/ModalDialog';
import type { WorkLogDTO, JournalDateGroup } from '../features/journal/types';

type DateRangeFilter = 'all' | '7d' | '30d' | '90d';

const DATE_RANGES: { id: DateRangeFilter; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'This month' },
  { id: '90d', label: 'Last 3 months' },
];

const GROUP_OPTIONS: { id: 'all' | JournalDateGroup; label: string }[] = [
  { id: 'all', label: 'All entries' },
  { id: 'Today', label: 'Today' },
  { id: 'Yesterday', label: 'Yesterday' },
  { id: 'This Week', label: 'This Week' },
  { id: 'Earlier', label: 'Earlier' },
];

function formatEntryDate(logDate: string): string {
  const parsed = new Date(`${logDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return logDate;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatEntryTime(createdAt: string): string {
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { logs, syncStatus, updateLog, deleteLog, importLogs, resetToSeeds } = useWorkJournal();

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [activeGroup, setActiveGroup] = useState<'all' | JournalDateGroup>('all');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(
    () => searchParams.get('entry')
  );
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync URL query params (?q= or ?entry=)
  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null && q !== searchQuery) {
      setSearchQuery(q);
    }
    const entryParam = searchParams.get('entry');
    if (entryParam) {
      setSelectedEntryId(entryParam);
    }
  }, [searchParams]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();

    return logs.filter((log) => {
      if (dateRange !== 'all') {
        const logTime = new Date(`${log.logDate}T00:00:00`).getTime();
        const days = (now - logTime) / (1000 * 3600 * 24);
        if (dateRange === '7d' && days > 7) return false;
        if (dateRange === '30d' && days > 31) return false;
        if (dateRange === '90d' && days > 92) return false;
      }

      if (!q) return true;
      return (
        log.statusUpdate.toLowerCase().includes(q) ||
        log.rawText.toLowerCase().includes(q) ||
        log.accomplishments.some((a) => a.toLowerCase().includes(q)) ||
        log.blockers.some((b) => b.toLowerCase().includes(q)) ||
        log.nextSteps.some((n) => n.title.toLowerCase().includes(q))
      );
    });
  }, [logs, searchQuery, dateRange]);

  const grouped = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

    const buckets: Record<JournalDateGroup, WorkLogDTO[]> = {
      Today: [],
      Yesterday: [],
      'This Week': [],
      Earlier: [],
    };

    for (const log of filteredLogs) {
      if (log.logDate === todayStr) buckets.Today.push(log);
      else if (log.logDate === yesterday) buckets.Yesterday.push(log);
      else if (log.logDate >= sevenDaysAgo) buckets['This Week'].push(log);
      else buckets.Earlier.push(log);
    }

    const order: JournalDateGroup[] = ['Today', 'Yesterday', 'This Week', 'Earlier'];
    return order
      .map((group) => ({ group, logs: buckets[group] }))
      .filter((g) => g.logs.length > 0);
  }, [filteredLogs]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = { all: filteredLogs.length };
    for (const g of grouped) counts[g.group] = g.logs.length;
    return counts;
  }, [grouped, filteredLogs.length]);

  const visibleGroups =
    activeGroup === 'all' ? grouped : grouped.filter((g) => g.group === activeGroup);

  const selectedEntry = useMemo(
    () => logs.find((l) => l.id === selectedEntryId) || null,
    [logs, selectedEntryId]
  );

  const closeDetail = () => {
    setSelectedEntryId(null);
    if (searchParams.has('entry')) {
      searchParams.delete('entry');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sekh-journal-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice(`Exported ${logs.length} journal entries to JSON.`);
    setTimeout(() => setBackupNotice(null), 3500);
  };

  const handleExportMarkdown = () => {
    const md = logs
      .map((l) => `# ${l.logDate}\n\n${l.statusUpdate}\n`)
      .join('\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sekh-work-journal-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice(`Exported ${logs.length} entries to Markdown.`);
    setTimeout(() => setBackupNotice(null), 3500);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkLogDTO[];
      if (!Array.isArray(parsed)) {
        setBackupNotice('Invalid backup file: expected a JSON array of work entries.');
        return;
      }
      const count = importLogs(parsed);
      setBackupNotice(`Imported ${count} entries into your Journal.`);
    } catch {
      setBackupNotice('Could not read backup file. Make sure it is valid JSON.');
    } finally {
      e.target.value = '';
      setTimeout(() => setBackupNotice(null), 4000);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-heading text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] text-foreground">
              Journal
            </h1>
            <span className="inline-flex items-center gap-1.5 text-[13px] text-foreground-muted">
              {syncStatus === 'synced' ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                  <span>Synced</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Local-first</span>
                </>
              )}
            </span>
          </div>
          <p className="text-[15px] text-foreground-muted mt-1">
            Your complete work history, organised chronologically.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={logs.length === 0}
            className="h-9 px-3 rounded-lg text-[13px] font-medium bg-surface hover:bg-surface-elevated text-foreground border border-border inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Markdown</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            disabled={logs.length === 0}
            className="h-9 px-3 rounded-lg text-[13px] font-medium bg-surface hover:bg-surface-elevated text-foreground border border-border inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
            <span>JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-3 rounded-lg text-[13px] font-medium bg-surface hover:bg-surface-elevated text-foreground border border-border inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => navigate('/capture?mode=write')}
            className="h-9 px-4 rounded-lg text-[13px] font-semibold bg-primary hover:bg-primary-hover text-primary-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New entry</span>
          </button>
        </div>
      </header>

      {backupNotice && (
        <div
          role="status"
          className="px-4 py-3 rounded-lg bg-primary-subtle border border-primary-border text-[13px] text-primary font-medium"
        >
          {backupNotice}
        </div>
      )}

      {/* Search & Date Range Bar */}
      <search className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-foreground-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search entries, outcomes, or obstacles…"
            aria-label="Search journal entries"
            className="w-full h-10 pl-10 pr-16 rounded-lg bg-surface border border-border text-[14px] text-foreground placeholder:text-foreground-muted/70 focus:border-border-focus transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-foreground-muted hover:text-foreground cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="relative shrink-0">
          <label htmlFor="journal-date-range" className="sr-only">
            Filter by date range
          </label>
          <select
            id="journal-date-range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
            className="w-full sm:w-auto appearance-none h-10 pl-3.5 pr-9 rounded-lg bg-surface border border-border text-[13px] font-medium text-foreground cursor-pointer"
          >
            {DATE_RANGES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-4 h-4 text-foreground-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
      </search>

      {/* Main Editorial Two-Column Layout (Date Rail + Chronological Entries) */}
      {logs.length === 0 ? (
        <div className="rounded-xl bg-surface border border-border p-10 sm:p-14 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-primary-subtle text-primary flex items-center justify-center mx-auto">
            <Inbox className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h2 className="font-heading text-[18px] font-semibold text-foreground">
              Your journal is empty
            </h2>
            <p className="text-[14px] text-foreground-muted leading-relaxed">
              Capture a voice note or write what you accomplished today. Every saved note becomes permanent evidence you can search and turn into reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/capture?mode=voice')}
              className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Capture first entry
            </button>
            <button
              type="button"
              onClick={resetToSeeds}
              className="px-4 py-2.5 rounded-lg bg-surface hover:bg-surface-elevated border border-border text-foreground text-[14px] font-medium transition-colors cursor-pointer"
            >
              Load sample entries
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Date Group Rail (Desktop Sidebar / Mobile Scroll Row) */}
          <aside className="md:col-span-3">
            <div className="flex md:flex-col gap-1 overflow-x-auto no-scrollbar pb-1 md:pb-0">
              {GROUP_OPTIONS.map((opt) => {
                const count = groupCounts[opt.id] || 0;
                const active = activeGroup === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveGroup(opt.id)}
                    className={`shrink-0 flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-[14px] transition-colors cursor-pointer text-left ${
                      active
                        ? 'bg-primary-subtle text-primary font-semibold'
                        : 'text-foreground-muted hover:text-foreground hover:bg-surface-elevated font-medium'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="text-[12px] tabular-nums opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Chronological Entry Feed */}
          <div className="md:col-span-9 space-y-6">
            {visibleGroups.length === 0 ? (
              <div className="rounded-xl bg-surface border border-border p-8 text-center space-y-2">
                <p className="text-[15px] font-medium text-foreground">
                  No entries match your current filter.
                </p>
                <p className="text-[14px] text-foreground-muted">
                  Try clearing your search or expanding the date range.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDateRange('all');
                    setActiveGroup('all');
                  }}
                  className="mt-2 text-[13px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              visibleGroups.map(({ group, logs: groupLogs }) => (
                <section key={group} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="font-heading text-[15px] font-semibold text-foreground">
                      {group}
                    </h2>
                    <span className="text-[13px] text-foreground-muted tabular-nums">
                      {groupLogs.length} {groupLogs.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-surface border border-border divide-y divide-border shadow-sm overflow-hidden">
                    {groupLogs.map((entry) => {
                      const summary =
                        entry.accomplishments[0] ||
                        entry.rawText.split('\n')[0] ||
                        'Work log entry';
                      const timeText = formatEntryTime(entry.createdAt);
                      const isVoice = entry.source === 'voice';

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setSelectedEntryId(entry.id)}
                          className="w-full text-left px-5 py-4 hover:bg-surface-subtle transition-colors flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-5 cursor-pointer group"
                        >
                          {/* Timestamp & Date Column */}
                          <div className="sm:w-28 shrink-0 flex items-center gap-2 text-[13px] text-foreground-muted tabular-nums pt-0.5">
                            <span
                              className="w-2 h-2 rounded-full bg-primary/70 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{timeText || entry.logDate}</span>
                          </div>

                          {/* Entry Summary & Metadata */}
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <p className="text-[15px] font-medium text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2">
                              {summary}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-foreground-muted">
                              <span className="inline-flex items-center gap-1">
                                {isVoice ? (
                                  <Mic className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                                )}
                                <span>{isVoice ? 'Voice' : 'Text'}</span>
                              </span>

                              <span>
                                {entry.isCompiled === false ? 'Saved note' : 'Compiled standup'}
                              </span>

                              {entry.accomplishments.length > 0 && (
                                <span className="tabular-nums">
                                  {entry.accomplishments.length}{' '}
                                  {entry.accomplishments.length === 1
                                    ? 'accomplishment'
                                    : 'accomplishments'}
                                </span>
                              )}

                              {entry.nextSteps.length > 0 && (
                                <span className="tabular-nums">
                                  {entry.nextSteps.length} next{' '}
                                  {entry.nextSteps.length === 1 ? 'step' : 'steps'}
                                </span>
                              )}

                              {group !== 'Today' && group !== 'Yesterday' && (
                                <span className="tabular-nums">{formatEntryDate(entry.logDate)}</span>
                              )}
                            </div>
                          </div>

                          <ArrowRight
                            className="hidden sm:block w-4 h-4 text-foreground-muted/60 group-hover:text-primary transition-colors shrink-0 mt-1"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      )}

      {/* Entry Detail, Inline Edit, and Confirmed Delete Modal */}
      {selectedEntry && (
        <JournalEntryDetailModal
          entry={selectedEntry}
          onClose={closeDetail}
          onUpdate={updateLog}
          onDelete={(id) => {
            deleteLog(id);
            closeDetail();
          }}
        />
      )}
    </div>
  );
}

interface JournalEntryDetailModalProps {
  entry: WorkLogDTO;
  onClose: () => void;
  onUpdate: (id: string, updates: WorkLogUpdates) => void;
  onDelete: (id: string) => void;
}

function JournalEntryDetailModal({
  entry,
  onClose,
  onUpdate,
  onDelete,
}: JournalEntryDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  const [editAccomplishments, setEditAccomplishments] = useState(
    entry.accomplishments.join('\n')
  );
  const [editBlockers, setEditBlockers] = useState((entry.blockers || []).join('\n'));
  const [editStatusUpdate, setEditStatusUpdate] = useState(entry.statusUpdate);

  useEffect(() => {
    setIsEditing(false);
    setConfirmingDelete(false);
    setEditAccomplishments(entry.accomplishments.join('\n'));
    setEditBlockers((entry.blockers || []).join('\n'));
    setEditStatusUpdate(entry.statusUpdate);
  }, [entry]);

  const handleSave = () => {
    const accomplishments = editAccomplishments
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const blockers = editBlockers
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const statusUpdate = editStatusUpdate.trim() || entry.statusUpdate;

    onUpdate(entry.id, { accomplishments, blockers, statusUpdate });
    setIsEditing(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(entry.statusUpdate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const sourceLabel = entry.source === 'voice' ? 'Voice capture' : 'Text note';

  return (
    <ModalDialog
      isOpen={true}
      onClose={onClose}
      title={formatEntryDate(entry.logDate)}
      description={`${formatEntryTime(entry.createdAt)} · ${sourceLabel}`}
      maxWidthClass="w-full max-w-2xl"
    >
      <div className="space-y-5">
        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmingDelete(false);
                setIsEditing((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                isEditing
                  ? 'bg-primary-subtle border-primary-border text-primary'
                  : 'border-border bg-surface hover:bg-surface-elevated text-foreground'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEditing ? 'Cancel edit' : 'Edit'}</span>
            </button>
          </div>

          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive-muted transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[13px] text-destructive font-medium">Delete entry?</span>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                autoFocus
                className="px-3 py-1.5 rounded-lg border border-border bg-surface text-[13px] font-medium text-foreground cursor-pointer"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                className="px-3 py-1.5 rounded-lg bg-destructive text-white text-[13px] font-semibold cursor-pointer"
              >
                Confirm delete
              </button>
            </div>
          )}
        </div>

        {/* Inline Edit Mode vs. Read Mode */}
        {isEditing ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-accomplishments"
                className="block text-[13px] font-medium text-foreground"
              >
                Accomplishments (one per line)
              </label>
              <textarea
                id="edit-accomplishments"
                value={editAccomplishments}
                onChange={(e) => setEditAccomplishments(e.target.value)}
                rows={4}
                className="w-full rounded-lg bg-background border border-border p-3 text-[14px] text-foreground focus:border-border-focus resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-blockers"
                className="block text-[13px] font-medium text-foreground"
              >
                Obstacles (one per line)
              </label>
              <textarea
                id="edit-blockers"
                value={editBlockers}
                onChange={(e) => setEditBlockers(e.target.value)}
                rows={2}
                className="w-full rounded-lg bg-background border border-border p-3 text-[14px] text-foreground focus:border-border-focus resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-standup-text"
                className="block text-[13px] font-medium text-foreground"
              >
                Standup / Entry document
              </label>
              <textarea
                id="edit-standup-text"
                value={editStatusUpdate}
                onChange={(e) => setEditStatusUpdate(e.target.value)}
                rows={6}
                className="w-full rounded-lg bg-background border border-border p-3 text-[14px] text-foreground focus:border-border-focus resize-y"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-lg border border-border bg-surface text-[13px] font-medium text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {entry.accomplishments.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-heading text-[14px] font-semibold text-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary" aria-hidden="true" />
                  <span>Accomplishments</span>
                </h2>
                <ul className="space-y-1.5 list-disc pl-5 text-[15px] text-foreground leading-relaxed">
                  {entry.accomplishments.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {entry.blockers.length > 0 && (
              <div className="space-y-2 rounded-lg bg-warning-subtle border border-warning/25 p-3.5">
                <h2 className="font-heading text-[14px] font-semibold text-warning flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  <span>Obstacles</span>
                </h2>
                <ul className="space-y-1 list-disc pl-5 text-[14px] text-foreground leading-relaxed">
                  {entry.blockers.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              </div>
            )}

            {entry.nextSteps.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-heading text-[14px] font-semibold text-foreground">
                  Extracted next steps
                </h2>
                <ul className="space-y-1.5 text-[14px] text-foreground">
                  {entry.nextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ArrowRight
                        className="w-4 h-4 text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{step.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2 pt-3 border-t border-border">
              <h2 className="font-heading text-[14px] font-semibold text-foreground">
                {entry.isCompiled === false ? 'Captured note' : 'Formatted standup'}
              </h2>
              <div className="rounded-lg bg-surface-subtle border border-border p-4 text-[14px] leading-relaxed text-foreground whitespace-pre-wrap">
                {entry.statusUpdate}
              </div>
            </div>

            {entry.rawText && entry.rawText.trim() !== entry.statusUpdate.trim() && (
              <div className="space-y-1.5">
                <h2 className="font-heading text-[13px] font-semibold text-foreground-muted">
                  Original raw note
                </h2>
                <p className="text-[14px] text-foreground-muted leading-relaxed whitespace-pre-wrap">
                  {entry.rawText}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
