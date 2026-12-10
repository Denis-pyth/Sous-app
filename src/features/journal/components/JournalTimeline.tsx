import { useState } from 'react';
import {
  Search,
  Calendar,
  Sparkles,
  Inbox,
  Filter,
  CheckCircle,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { WorkLogCard } from './WorkLogCard';
import type { GroupedWorkLogs, WorkLogDTO } from '../types';
import type { WorkLogUpdates } from '../useWorkJournal';

interface JournalTimelineProps {
  groups: GroupedWorkLogs[];
  totalLogs: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onUpdateLog: (id: string, updates: WorkLogUpdates) => void;
  onDeleteLog: (id: string) => void;
  onNewBraindump: () => void;
  onOpenBragDoc: () => void;
  onResetSeeds: () => void;
}

export function JournalTimeline({
  groups,
  totalLogs,
  searchQuery,
  onSearchChange,
  onUpdateLog,
  onDeleteLog,
  onNewBraindump,
  onOpenBragDoc,
  onResetSeeds,
}: JournalTimelineProps) {
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('all');

  const filteredGroups = selectedGroupFilter === 'all'
    ? groups
    : groups.filter((g) => g.group.toLowerCase().replace(' ', '_') === selectedGroupFilter);

  return (
    <div className="space-y-6">
      {/* Search Bar & Quick Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-foreground-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search past wins, tickets, blockers, or keywords…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface border border-border text-foreground placeholder:text-foreground-muted/60 text-sm focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-foreground-muted hover:text-foreground cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Group Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All History' },
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: 'this_week', label: 'This Week' },
            { id: 'earlier', label: 'Earlier' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedGroupFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedGroupFilter === tab.id
                  ? 'bg-surface-elevated text-primary font-semibold border border-primary/20'
                  : 'text-foreground-muted hover:text-foreground hover:bg-surface-elevated/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State when no logs exist */}
      {totalLogs === 0 && (
        <div className="p-8 sm:p-12 rounded-2xl border border-dashed border-border text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mx-auto">
            <Inbox className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="font-semibold text-foreground text-base">Your Journal is Empty</h3>
            <p className="text-xs text-foreground-muted leading-relaxed">
              Whenever you transform an end-of-day braindump in Work Capture, your accomplishments and standup are permanently preserved here.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={onNewBraindump}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer"
            >
              Write First Braindump
            </button>
            <button
              onClick={onResetSeeds}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-surface-elevated hover:bg-surface-elevated/80 text-foreground-muted hover:text-foreground border border-border transition-colors cursor-pointer"
            >
              Load Sample Evidence
            </button>
          </div>
        </div>
      )}

      {/* Empty State when search returns no match */}
      {totalLogs > 0 && filteredGroups.length === 0 && (
        <div className="p-8 rounded-xl border border-border bg-surface/40 text-center space-y-2">
          <p className="text-sm font-medium text-foreground">No evidence matched "{searchQuery}"</p>
          <p className="text-xs text-foreground-muted">Try searching with a different term or clear your search query.</p>
          <button
            onClick={() => onSearchChange('')}
            className="mt-2 text-xs font-medium text-primary hover:underline cursor-pointer"
          >
            Reset Search
          </button>
        </div>
      )}

      {/* Chronological Grouped Timeline */}
      {filteredGroups.map((groupData) => (
        <div key={groupData.group} className="space-y-3">
          {/* Section Date Badge Header */}
          <div className="flex items-center gap-2.5 pb-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
              <span>{groupData.group}</span>
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface-elevated text-foreground-muted border border-border">
              {groupData.logs.length} {groupData.logs.length === 1 ? 'log' : 'logs'}
            </span>
            <div className="flex-1 h-px bg-border/60" />
          </div>

          {/* Cards within this date section */}
          <div className="pt-2">
            {groupData.logs.map((log) => (
              <WorkLogCard
                key={log.id}
                log={log}
                onUpdate={onUpdateLog}
                onDelete={onDeleteLog}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
