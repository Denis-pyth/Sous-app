import type { Reminder } from '../lib/supabase';

export type ReminderFilterKey = 'all' | 'today' | 'tomorrow' | 'scheduled' | 'completed';

const filters: { key: ReminderFilterKey; label: string }[] = [
  { key: 'all', label: 'All Active' },
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'scheduled', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

function getCount(reminders: Reminder[], key: ReminderFilterKey): number {
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  switch (key) {
    case 'all':
      return reminders.filter((r) => !r.is_completed).length;
    case 'today':
      return reminders.filter((r) => !r.is_completed && (!r.due_date || r.due_date <= today)).length;
    case 'tomorrow':
      return reminders.filter((r) => !r.is_completed && r.due_date === tomorrow).length;
    case 'scheduled':
      return reminders.filter((r) => !r.is_completed && r.due_date && r.due_date > tomorrow).length;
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
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
      {filters.map(({ key, label }) => {
        const isActive = activeFilter === key;
        const count = getCount(reminders, key);
        return (
          <button
            key={key}
            onClick={() => onFilterChange(key)}
            className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
              isActive
                ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                : 'bg-surface text-foreground-muted hover:text-foreground border border-border'
            }`}
          >
            {label}
            {count > 0 && (
              <span
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-[10px] font-mono font-semibold px-1 ${
                  isActive
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-surface-elevated text-foreground-muted'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
