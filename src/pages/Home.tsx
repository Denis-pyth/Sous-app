import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Download,
  Upload,
  Cloud,
  HardDrive,
} from 'lucide-react';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import { JournalTimeline } from '../features/journal/components/JournalTimeline';
import { BragDocumentModal } from '../features/journal/components/BragDocumentModal';
import type { WorkLogDTO } from '../features/journal/types';

export function Home() {
  const navigate = useNavigate();
  const { logs, syncStatus, updateLog, deleteLog, importLogs, stats, groupLogs, resetToSeeds } = useWorkJournal();
  const [searchQuery, setSearchQuery] = useState('');
  const [showBragModal, setShowBragModal] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const grouped = groupLogs(searchQuery);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logit-journal-backup-${new Date().toISOString().split('T')[0]}.json`;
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
    a.download = `logit-work-journal-${new Date().toISOString().split('T')[0]}.md`;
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
        setBackupNotice('Invalid backup file: expected a JSON array of work logs.');
        return;
      }
      const count = importLogs(parsed);
      setBackupNotice(`Imported ${count} entries into your Work Journal.`);
    } catch {
      setBackupNotice('Could not read backup file. Make sure it is valid JSON.');
    } finally {
      e.target.value = '';
      setTimeout(() => setBackupNotice(null), 4000);
    }
  };

  return (
    <div className="flex flex-col min-h-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
      {/* Top Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Work Journal
            </h1>
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-surface-elevated text-foreground-muted border border-border flex items-center gap-1">
              {syncStatus === 'synced' ? (
                <>
                  <Cloud className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400">DB Synced</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3 h-3 text-foreground-muted" />
                  <span>Local-First</span>
                </>
              )}
            </span>
          </div>
          <p className="text-[13px] sm:text-[14px] text-foreground-muted">
            Permanent chronological record of what you accomplished, delivered, and resolved each day.
          </p>
        </div>

        {/* Compact, High-Craft Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleExportMarkdown}
            disabled={logs.length === 0}
            className="h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap bg-surface-elevated hover:bg-surface-elevated/80 text-foreground-muted hover:text-foreground border border-border flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
            title="Export journal as Markdown"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.md</span>
          </button>

          <button
            onClick={handleExportJson}
            disabled={logs.length === 0}
            className="h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap bg-surface-elevated hover:bg-surface-elevated/80 text-foreground-muted hover:text-foreground border border-border flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
            title="Export full JSON backup"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.json</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap bg-surface-elevated hover:bg-surface-elevated/80 text-foreground-muted hover:text-foreground border border-border flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Import JSON backup"
          >
            <Upload className="w-3.5 h-3.5" />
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
            onClick={() => setShowBragModal(true)}
            className="h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap bg-surface-elevated hover:bg-surface-elevated/80 text-foreground border border-border flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-foreground-muted" />
            <span>Performance Dossier</span>
          </button>

          <button
            onClick={() => navigate('/')}
            className="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Entry</span>
          </button>
        </div>
      </header>

      {backupNotice && (
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary font-medium">
          {backupNotice}
        </div>
      )}

      {/* Bold, Real-World Metric Cards (Clean, Typographic, No Sloppy AI Icons) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-8">
        <div className="p-3.5 rounded-xl bg-surface border border-border/80 hover:border-border transition-colors">
          <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider block">
            Wins Verified
          </span>
          <div className="text-2xl font-bold tracking-tight text-foreground font-mono mt-1">
            {stats.totalWins}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-surface border border-border/80 hover:border-border transition-colors">
          <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider block">
            Days Logged
          </span>
          <div className="text-2xl font-bold tracking-tight text-foreground font-mono mt-1">
            {stats.totalEntries}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-surface border border-border/80 hover:border-border transition-colors">
          <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider block">
            Obstacles Solved
          </span>
          <div className="text-2xl font-bold tracking-tight text-foreground font-mono mt-1">
            {stats.totalBlockers}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-surface border border-border/80 hover:border-border transition-colors">
          <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider block">
            Next Steps
          </span>
          <div className="text-2xl font-bold tracking-tight text-foreground font-mono mt-1">
            {stats.totalNextSteps}
          </div>
        </div>
      </div>

      {/* Main Chronological Timeline Feed */}
      <JournalTimeline
        groups={grouped}
        totalLogs={logs.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onUpdateLog={updateLog}
        onDeleteLog={deleteLog}
        onNewBraindump={() => navigate('/')}
        onOpenBragDoc={() => setShowBragModal(true)}
        onResetSeeds={resetToSeeds}
      />

      {/* Career Appraisal & Performance Dossier Modal */}
      <BragDocumentModal
        isOpen={showBragModal}
        onClose={() => setShowBragModal(false)}
        logs={logs}
      />
    </div>
  );
}
