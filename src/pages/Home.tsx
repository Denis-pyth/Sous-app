import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
} from 'lucide-react';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import { JournalTimeline } from '../features/journal/components/JournalTimeline';
import { BragDocumentModal } from '../features/journal/components/BragDocumentModal';

export function Home() {
  const navigate = useNavigate();
  const { logs, deleteLog, stats, groupLogs, resetToSeeds } = useWorkJournal();
  const [searchQuery, setSearchQuery] = useState('');
  const [showBragModal, setShowBragModal] = useState(false);

  const grouped = groupLogs(searchQuery);

  return (
    <div className="flex flex-col min-h-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
      {/* Top Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Work Journal
            </h1>
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-surface-elevated text-foreground-muted border border-border">
              Evidence Log
            </span>
          </div>
          <p className="text-[13px] sm:text-[14px] text-foreground-muted">
            Permanent chronological record of what you accomplished, delivered, and resolved each day.
          </p>
        </div>

        {/* Compact, High-Craft Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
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
