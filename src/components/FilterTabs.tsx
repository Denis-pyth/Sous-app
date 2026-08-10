import type { FilterKey } from '../pages/Home';
import type { Reminder } from '../lib/supabase';

const filters: { key: FilterKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'important', label: 'Important' },
  { key: 'completed', label: 'Completed' },
];

function getCount(reminders: Reminder[], key: FilterKey): number {
  const today = new Date().toISOString().split('T')[0];
  switch (key) {
    case 'today':
      return reminders.filter((r) => !r.is_completed && (!r.due_date || r.due_date <= today)).length;
    case 'scheduled':
      return reminders.filter((r) => !r.is_completed && r.due_date && r.due_date > today).length;
    case 'important':
      return reminders.filter((r) => r.is_important && !r.is_completed).length;
    case 'completed':
      return reminders.filter((r) => r.is_completed).length;
  }
}

interface FilterTabsProps {
  activeFilter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  reminders: Reminder[];
}

export function FilterTabs({ activeFilter, onFilterChange, reminders }: FilterTabsProps) {
  return (
    <div className="px-5 pb-4 flex gap-2 overflow-x-auto scrollbar-none">
      {filters.map(({ key, label }) => {
        const isActive = activeFilter === key;
        const count = getCount(reminders, key);
        return (
          <button
            key={key}
            onClick={() => onFilterChange(key)}
            className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium transition-all duration-150 cursor-pointer ${
              isActive
                ? 'bg-primary text-white'
                : 'bg-surface text-foreground-muted hover:text-foreground border border-border'
            }`}
          >
            {label}
            {count > 0 && (
              <span
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-[11px] font-semibold px-1 ${
                  isActive
                    ? 'bg-white/20 text-white'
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
