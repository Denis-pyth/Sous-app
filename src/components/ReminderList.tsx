import { ReminderItem } from './ReminderItem';
import type { Reminder } from '../lib/supabase';
import type { ReminderFilterKey } from './FilterTabs';

interface ReminderListProps {
  reminders: Reminder[];
  loading: boolean;
  filter: ReminderFilterKey;
  onToggleComplete: (id: string, completed: boolean) => void;
  onToggleImportant: (id: string, important: boolean) => void;
  onDelete: (id: string) => void;
  onEdit: (reminder: Reminder) => void;
  onPushToCalendar?: (reminder: Reminder) => void;
  pushingCalendarId?: string | null;
}

function getEmptyMessage(filter: ReminderFilterKey): { title: string; subtitle: string } {
  switch (filter) {
    case 'all':
      return {
        title: 'No active reminders',
        subtitle: 'Add a new next step below or extract them from your daily braindump.',
      };
    case 'today':
      return {
        title: 'All clear for today',
        subtitle: 'No tasks due today. Everything is on schedule.',
      };
    case 'tomorrow':
      return {
        title: 'Nothing scheduled for tomorrow',
        subtitle: 'Extract tasks from your daily work log to line up tomorrow’s priorities.',
      };
    case 'scheduled':
      return {
        title: 'No upcoming scheduled tasks',
        subtitle: 'Tasks with future due dates will appear here.',
      };
    case 'completed':
      return {
        title: 'No completed tasks yet',
        subtitle: 'Checking off a reminder marks it done and rolls it into your daily journal evidence.',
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
  onPushToCalendar,
  pushingCalendarId,
}: ReminderListProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[64px] rounded-xl bg-surface/50 border border-border animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (reminders.length === 0) {
    const msg = getEmptyMessage(filter);
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center rounded-2xl border border-dashed border-border/70 my-2">
        <h3 className="text-sm font-semibold text-foreground mb-1">
          {msg.title}
        </h3>
        <p className="text-xs text-foreground-muted max-w-xs leading-relaxed">
          {msg.subtitle}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {reminders.map((reminder) => (
        <ReminderItem
          key={reminder.id}
          reminder={reminder}
          onToggleComplete={onToggleComplete}
          onToggleImportant={onToggleImportant}
          onDelete={onDelete}
          onEdit={onEdit}
          onPushToCalendar={onPushToCalendar}
          isPushingCalendar={pushingCalendarId === reminder.id}
        />
      ))}
    </div>
  );
}
