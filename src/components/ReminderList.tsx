import { ReminderItem } from './ReminderItem';
import type { Reminder } from '../lib/supabase';
import type { FilterKey } from '../pages/Home';

interface ReminderListProps {
  reminders: Reminder[];
  loading: boolean;
  filter: FilterKey;
  onToggleComplete: (id: string, completed: boolean) => void;
  onToggleImportant: (id: string, important: boolean) => void;
  onDelete: (id: string) => void;
  onEdit: (reminder: Reminder) => void;
}

function getEmptyMessage(filter: FilterKey): { title: string; subtitle: string } {
  switch (filter) {
    case 'today':
      return {
        title: 'All clear for today',
        subtitle: 'Nothing due — enjoy the breathing room.',
      };
    case 'scheduled':
      return {
        title: 'Nothing scheduled yet',
        subtitle: 'Add a reminder with a future date to see it here.',
      };
    case 'important':
      return {
        title: 'No flagged reminders',
        subtitle: 'Tap the star on any reminder to mark it as important.',
      };
    case 'completed':
      return {
        title: 'Nothing completed yet',
        subtitle: 'Checking off a reminder moves it here.',
      };
  }
}

export function ReminderList({
  reminders,
  loading,
  filter,
  onToggleComplete,
  onToggleImportant,
  onDelete,
  onEdit,
}: ReminderListProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[72px] rounded-xl skeleton-shimmer"
          />
        ))}
      </div>
    );
  }

  if (reminders.length === 0) {
    const msg = getEmptyMessage(filter);
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
        <div className="w-16 h-16 rounded-full bg-surface flex items-center justify-center mb-4">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-foreground-muted"
          >
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
          </svg>
        </div>
        <h3 className="text-[15px] font-semibold text-foreground mb-1">
          {msg.title}
        </h3>
        <p className="text-[13px] text-foreground-muted max-w-xs leading-relaxed">
          {msg.subtitle}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {reminders.map((reminder) => (
        <ReminderItem
          key={reminder.id}
          reminder={reminder}
          onToggleComplete={onToggleComplete}
          onToggleImportant={onToggleImportant}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
}
