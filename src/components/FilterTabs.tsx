import type { Reminder } from '../types/reminder';

export type ReminderFilterKey = 'all' | 'today' | 'scheduled' | 'completed';

const FILTERS: { key: ReminderFilterKey; label: string }[] = [
  { key: 'all', label: 'Pending' },
  { key: 'today', label: 'Today' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'completed', label: 'Completed' },
];

function getCount(reminders: Reminder[], key: ReminderFilterKey): number {
  const today = new Date().toISOString().split('T')[0];

  switch (key) {
    case 'all':
      return reminders.filter((r) => !r.is_completed).length;
    case 'today':
      return reminders.filter((r) => !r.is_completed && (!r.due_date || r.due_date <= today)).length;
    case 'scheduled':
      return reminders.filter((r) => !r.is_completed && Boolean(r.due_date)).length;
    case 'completed':
      return reminders.filter((r) => r.is_completed).length;
  }
}

interface FilterTabsProps {
  activeFilter: ReminderFilterKey;
  onFilterChange: (filter: ReminderFilterKey) => void;
  reminders: Reminder[];
}

export function FilterTabs({ activeFilter, onFilterChange, reminders }: FilterTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Filter reminders"
      className="flex items-center gap-6 border-b border-border overflow-x-auto no-scrollbar"
    >
      {FILTERS.map(({ key, label }) => {
        const isActive = activeFilter === key;
        const count = getCount(reminders, key);
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onFilterChange(key)}
            className={`shrink-0 inline-flex items-center gap-2 pb-3 text-[14px] border-b-2 transition-colors cursor-pointer ${
              isActive
                ? 'border-primary text-foreground font-semibold'
                : 'border-transparent text-foreground-muted hover:text-foreground font-medium'
            }`}
          >
            <span>{label}</span>
            <span className="text-[12px] tabular-nums text-foreground-muted">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
