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
  Inbox,
} from 'lucide-react';
import { useWorkJournal, type WorkLogUpdates } from '../features/journal/useWorkJournal';
import { ModalDialog } from '../components/ModalDialog';
import { MarkdownDocument } from '../components/MarkdownDocument';
import {
  buildJournalMarkdown,
  exportAsMarkdown,
  exportAsPdf,
  exportAsWordDoc,
} from '../lib/exportDocument';
import { DATA_SYNCED_EVENT } from '../lib/guestSync';
import type { WorkLogDTO, JournalDateGroup } from '../features/journal/types';

type DateRangeFilter = '7d' | '30d' | '90d' | 'all';

const DATE_RANGES: { id: DateRangeFilter; label: string }[] = [
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: '90d', label: '90d' },
  { id: 'all', label: 'All' },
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
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(
    () => searchParams.get('entry')
  );
  const [mobileModalOpen, setMobileModalOpen] = useState(() => Boolean(searchParams.get('entry')));
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Sync URL query params (?q= or ?entry=)
  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null && q !== searchQuery) {
      setSearchQuery(q);
    }
    const entryParam = searchParams.get('entry');
    if (entryParam) {
      setSelectedEntryId(entryParam);
      if (window.innerWidth < 1024) {
        setMobileModalOpen(true);
      }
    }
  }, [searchParams]);

  // Close export popover on outside click
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [exportMenuOpen]);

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

  // Keep desktop inspector populated with the first visible entry when none is selected
  const activeEntry = useMemo(() => {
    if (selectedEntryId) {
      const exact = filteredLogs.find((l) => l.id === selectedEntryId);
      if (exact) return exact;
      const fromAll = logs.find((l) => l.id === selectedEntryId);
      if (fromAll) return fromAll;
    }
    return filteredLogs[0] || null;
  }, [filteredLogs, logs, selectedEntryId]);

  const handleSelectEntry = (entryId: string) => {
    setSelectedEntryId(entryId);
    if (window.innerWidth < 1024) {
      setMobileModalOpen(true);
    }
  };

  const closeMobileModal = () => {
    setMobileModalOpen(false);
    if (searchParams.has('entry')) {
      searchParams.delete('entry');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleDeleteEntry = (id: string) => {
    deleteLog(id);
    if (selectedEntryId === id) {
      setSelectedEntryId(null);
    }
    setMobileModalOpen(false);
    window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
  };

  const handleExportJson = () => {
    setExportMenuOpen(false);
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

  const handleExportPdf = () => {
    setExportMenuOpen(false);
    const md = buildJournalMarkdown(logs);
    exportAsPdf({
      title: 'Work Journal',
      subtitle: `${logs.length} documented ${logs.length === 1 ? 'entry' : 'entries'}`,
      markdown: md,
    });
  };

  const handleExportWord = () => {
    setExportMenuOpen(false);
    const md = buildJournalMarkdown(logs);
    exportAsWordDoc({
      filename: `sekh-work-journal-${new Date().toISOString().split('T')[0]}.doc`,
      title: 'Work Journal',
      subtitle: `${logs.length} documented ${logs.length === 1 ? 'entry' : 'entries'}`,
      markdown: md,
    });
    setBackupNotice(`Exported ${logs.length} entries to Word (.doc).`);
    setTimeout(() => setBackupNotice(null), 3500);
  };

  const handleExportMarkdown = () => {
    setExportMenuOpen(false);
    const md = buildJournalMarkdown(logs);
    exportAsMarkdown(`sekh-work-journal-${new Date().toISOString().split('T')[0]}.md`, md);
    setBackupNotice(`Exported ${logs.length} entries to Markdown.`);
    setTimeout(() => setBackupNotice(null), 3500);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setExportMenuOpen(false);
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
      window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
    } catch {
      setBackupNotice('Could not read backup file. Make sure it is valid JSON.');
    } finally {
      e.target.value = '';
      setTimeout(() => setBackupNotice(null), 4000);
    }
  };

  return (
    <div className="max-w-[1044px] mx-auto px-4 sm:px-8 py-6 lg:py-8 space-y-6">
      {/* Header: Work Journal + Range Segmented Filter + Export */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">
            Work Journal
          </h1>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-muted">
            {syncStatus === 'synced' ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Synced</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Local</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Range Filter: 7d / 30d / 90d / All */}
          <div
            role="radiogroup"
            aria-label="Date range"
            className="inline-flex items-center p-0.5 rounded-[8px] bg-surface-2 border border-line"
          >
            {DATE_RANGES.map((opt) => {
              const active = dateRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setDateRange(opt.id)}
                  className={`px-3 py-1.5 rounded-[6px] text-[12px] sekh-tabular transition-colors cursor-pointer ${
                    active
                      ? 'bg-surface text-ink font-semibold shadow-sm'
                      : 'text-ink-muted hover:text-ink font-medium'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Export Dropdown (.md / .json / Import) */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-expanded={exportMenuOpen}
              className="h-9 px-3 rounded-[8px] bg-surface border border-line hover:border-line-focus text-[13px] font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              <span>Export</span>
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-[8px] bg-surface border border-line shadow-md py-1 z-30">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={logs.length === 0}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[13px] font-medium text-ink hover:bg-surface-2 text-left disabled:opacity-40 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  <span>PDF document</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportWord}
                  disabled={logs.length === 0}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-ink hover:bg-surface-2 text-left disabled:opacity-40 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                  <span>Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  disabled={logs.length === 0}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-ink hover:bg-surface-2 text-left disabled:opacity-40 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                  <span>Markdown (.md)</span>
                </button>
                <div className="border-t border-line my-1" />
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={logs.length === 0}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-ink-muted hover:text-ink hover:bg-surface-2 text-left disabled:opacity-40 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>JSON backup</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-ink-muted hover:text-ink hover:bg-surface-2 text-left cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Import JSON</span>
                </button>
              </div>
            )}
          </div>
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
            className="h-9 px-3.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New entry</span>
          </button>
        </div>
      </header>

      {backupNotice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-[8px] bg-accent-bg border border-accent-border text-[13px] text-accent font-medium"
        >
          {backupNotice}
        </div>
      )}

      {/* Search Bar */}
      <search className="relative">
        <Search
          className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search entries, outcomes, or obstacles…"
          aria-label="Search journal entries"
          className="w-full h-10 pl-10 pr-16 rounded-[8px] bg-surface border border-line focus:border-accent text-[13.5px] text-ink placeholder:text-ink-muted/70 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-ink-muted hover:text-ink cursor-pointer"
          >
            Clear
          </button>
        )}
      </search>

      {/* Empty State */}
      {logs.length === 0 ? (
        <div className="rounded-[10px] bg-surface border border-line p-10 sm:p-14 text-center space-y-4">
          <div className="w-11 h-11 rounded-[10px] bg-accent-bg border border-accent-border text-accent flex items-center justify-center mx-auto">
            <Inbox className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h2 className="text-[16px] font-semibold text-ink">Your journal is empty</h2>
            <p className="text-[13.5px] text-ink-secondary leading-relaxed">
              Capture a voice note or write what you accomplished today. Every saved note becomes permanent evidence you can search and turn into reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => navigate('/capture?mode=voice')}
              className="px-4 py-2 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13.5px] font-semibold transition-colors cursor-pointer"
            >
              Capture first entry
            </button>
            <button
              type="button"
              onClick={() => {
                resetToSeeds();
                window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
              }}
              className="px-4 py-2 rounded-[8px] bg-surface hover:bg-surface-2 border border-line text-ink text-[13.5px] font-medium transition-colors cursor-pointer"
            >
              Load sample entries
            </button>
          </div>
        </div>
      ) : (
        /* Desktop 56% / 44% Split Timeline & Sticky Inspector */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Timeline (56%) */}
          <div className="lg:col-span-7 min-w-0 space-y-6">
            {grouped.length === 0 ? (
              <div className="rounded-[10px] bg-surface border border-line p-8 text-center space-y-2">
                <p className="text-[14px] font-medium text-ink">
                  No entries match your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDateRange('all');
                  }}
                  className="text-[13px] font-semibold text-accent hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              grouped.map(({ group, logs: groupLogs }) => (
                <section key={group} className="space-y-1">
                  <div className="flex items-center justify-between pb-2 border-b border-line">
                    <h2 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                      {group}
                    </h2>
                    <span className="sekh-tabular text-[11.5px] text-ink-muted">
                      {groupLogs.length}
                    </span>
                  </div>

                  <div className="divide-y divide-line-subtle">
                    {groupLogs.map((entry) => {
                      const isActive = activeEntry?.id === entry.id;
                      const title =
                        entry.accomplishments[0] ||
                        entry.rawText.split('\n')[0] ||
                        'Work log entry';
                      const timeText = formatEntryTime(entry.createdAt);
                      const isVoice = entry.source === 'voice';

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => handleSelectEntry(entry.id)}
                          aria-current={isActive ? 'true' : undefined}
                          className={`w-full text-left flex items-start gap-4 py-3.5 px-3 transition-colors duration-150 cursor-pointer border-l-[2.5px] ${
                            isActive
                              ? 'bg-surface border-l-accent'
                              : 'border-l-transparent hover:bg-surface-2/40'
                          }`}
                        >
                          <span className="sekh-tabular w-16 shrink-0 text-[11.5px] text-ink-muted pt-0.5">
                            {group === 'Today' || group === 'Yesterday'
                              ? timeText || entry.logDate
                              : entry.logDate.slice(5)}
                          </span>

                          <div className="flex-1 min-w-0 space-y-1">
                            <p
                              className={`text-[14px] leading-snug line-clamp-2 ${
                                isActive ? 'font-semibold text-ink' : 'font-medium text-ink'
                              }`}
                            >
                              {title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-ink-muted">
                              <span className="inline-flex items-center gap-1">
                                {isVoice ? (
                                  <Mic className="w-3 h-3" aria-hidden="true" />
                                ) : (
                                  <FileText className="w-3 h-3" aria-hidden="true" />
                                )}
                                <span>{isVoice ? 'Voice' : 'Text'}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {entry.isCompiled === false ? 'Raw note' : 'Compiled'}
                              </span>
                              {entry.accomplishments.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="sekh-tabular">
                                    {entry.accomplishments.length}{' '}
                                    {entry.accomplishments.length === 1 ? 'win' : 'wins'}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>

          {/* Right Sticky Inspector (Desktop 44%) */}
          <aside className="hidden lg:block lg:col-span-5 min-w-0 sticky top-6">
            {activeEntry ? (
              <div className="rounded-[10px] bg-surface border border-line overflow-hidden">
                <JournalEntryDetailContent
                  entry={activeEntry}
                  syncStatus={syncStatus}
                  onUpdate={updateLog}
                  onDelete={handleDeleteEntry}
                />
              </div>
            ) : (
              <div className="rounded-[10px] border border-dashed border-line p-8 text-center text-[13px] text-ink-muted">
                Select an entry from the timeline to inspect details.
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Mobile Entry Inspector Modal (< 1024px) */}
      {mobileModalOpen && activeEntry && (
        <ModalDialog
          isOpen={true}
          onClose={closeMobileModal}
          title={formatEntryDate(activeEntry.logDate)}
          description={`${formatEntryTime(activeEntry.createdAt)} · ${
            activeEntry.source === 'voice' ? 'Voice capture' : 'Text note'
          }`}
          maxWidthClass="max-w-lg"
        >
          <JournalEntryDetailContent
            entry={activeEntry}
            syncStatus={syncStatus}
            onUpdate={updateLog}
            onDelete={handleDeleteEntry}
            compactHeader
          />
        </ModalDialog>
      )}
    </div>
  );
}

interface JournalEntryDetailContentProps {
  entry: WorkLogDTO;
  syncStatus: string;
  onUpdate: (id: string, updates: WorkLogUpdates) => void;
  onDelete: (id: string) => void;
  compactHeader?: boolean;
}

function JournalEntryDetailContent({
  entry,
  syncStatus,
  onUpdate,
  onDelete,
  compactHeader = false,
}: JournalEntryDetailContentProps) {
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
  const wordCount = entry.rawText ? entry.rawText.trim().split(/\s+/).length : 0;

  return (
    <div className={compactHeader ? 'space-y-4' : ''}>
      {/* Desktop Inspector Header */}
      {!compactHeader && (
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-ink">
              {formatEntryDate(entry.logDate)}
            </p>
            <p className="sekh-tabular text-[12px] text-ink-muted mt-0.5">
              {formatEntryTime(entry.createdAt)} · {sourceLabel} · {wordCount} words
            </p>
          </div>
          <span className="text-[11.5px] text-ink-muted shrink-0">
            {syncStatus === 'synced' ? 'Synced' : 'Local'}
          </span>
        </div>
      )}

      {/* Action Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 ${
          compactHeader ? 'pb-3 border-b border-line' : 'px-5 py-2.5 border-b border-line bg-sidebar/40'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12px] font-medium text-ink transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3 h-3 text-accent" aria-hidden="true" />
            ) : (
              <Copy className="w-3 h-3 text-ink-muted" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmingDelete(false);
              setIsEditing((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border text-[12px] font-medium transition-colors cursor-pointer ${
              isEditing
                ? 'bg-accent-bg border-accent-border text-accent'
                : 'border-line bg-surface hover:bg-surface-2 text-ink'
            }`}
          >
            <Pencil className="w-3 h-3" aria-hidden="true" />
            <span>{isEditing ? 'Cancel' : 'Edit'}</span>
          </button>
        </div>

        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium text-ink-muted hover:text-danger hover:bg-danger-bg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            <span>Delete</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="px-2.5 py-1 rounded-[6px] border border-line bg-surface text-[12px] font-medium text-ink cursor-pointer"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={() => onDelete(entry.id)}
              className="px-2.5 py-1 rounded-[6px] bg-danger text-white text-[12px] font-semibold cursor-pointer"
            >
              Confirm
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className={compactHeader ? 'space-y-4' : 'p-5 space-y-5 max-h-[calc(100dvh-210px)] overflow-y-auto'}>
        {isEditing ? (
          <div className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="edit-acc" className="block text-[12px] font-medium text-ink-secondary">
                Accomplishments (one per line)
              </label>
              <textarea
                id="edit-acc"
                value={editAccomplishments}
                onChange={(e) => setEditAccomplishments(e.target.value)}
                rows={4}
                className="w-full rounded-[8px] bg-canvas border border-line p-2.5 text-[13px] text-ink focus:border-accent resize-y"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-blk" className="block text-[12px] font-medium text-ink-secondary">
                Obstacles (one per line)
              </label>
              <textarea
                id="edit-blk"
                value={editBlockers}
                onChange={(e) => setEditBlockers(e.target.value)}
                rows={2}
                className="w-full rounded-[8px] bg-canvas border border-line p-2.5 text-[13px] text-ink focus:border-accent resize-y"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-md" className="block text-[12px] font-medium text-ink-secondary">
                Compiled summary
              </label>
              <textarea
                id="edit-md"
                value={editStatusUpdate}
                onChange={(e) => setEditStatusUpdate(e.target.value)}
                rows={6}
                className="w-full rounded-[8px] bg-canvas border border-line p-2.5 text-[13px] text-ink focus:border-accent resize-y"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3.5 py-1.5 rounded-[8px] border border-line bg-surface text-[12.5px] font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-3.5 py-1.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12.5px] font-semibold cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <h3 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                {entry.isCompiled === false ? 'Saved note' : 'Compiled summary'}
              </h3>
              <MarkdownDocument content={entry.statusUpdate} />
            </div>

            {entry.accomplishments.length > 0 && (
              <div className="space-y-1.5 pt-3 border-t border-line-subtle">
                <h3 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                  Accomplishments
                </h3>
                <ul className="space-y-1 list-disc pl-4 text-[13.5px] text-ink leading-relaxed">
                  {entry.accomplishments.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {entry.blockers.length > 0 && (
              <div className="space-y-1.5 pt-3 border-t border-line-subtle">
                <h3 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                  Obstacles
                </h3>
                <ul className="space-y-1 list-disc pl-4 text-[13.5px] text-ink-secondary leading-relaxed">
                  {entry.blockers.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              </div>
            )}

            {entry.nextSteps.length > 0 && (
              <div className="space-y-1.5 pt-3 border-t border-line-subtle">
                <h3 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                  Next steps
                </h3>
                <ul className="space-y-1 list-disc pl-4 text-[13.5px] text-ink leading-relaxed">
                  {entry.nextSteps.map((step, idx) => (
                    <li key={idx}>{step.title}</li>
                  ))}
                </ul>
              </div>
            )}

            {entry.rawText && entry.rawText.trim() !== entry.statusUpdate.trim() && (
              <div className="space-y-1.5 pt-3 border-t border-line-subtle">
                <h3 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                  Original transcript
                </h3>
                <p className="text-[13px] text-ink-secondary leading-relaxed whitespace-pre-wrap">
                  {entry.rawText}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
