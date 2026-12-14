import { ReminderItem } from './ReminderItem';
import type { Reminder } from '../types/reminder';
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
        title: 'No pending reminders',
        subtitle:
          'Add a follow-up above or extract next steps automatically when you compile a capture.',
      };
    case 'today':
      return {
        title: 'Nothing due today',
        subtitle: 'You are caught up on today’s scheduled tasks.',
      };
    case 'scheduled':
      return {
        title: 'No scheduled tasks',
        subtitle: 'Add a due date to any reminder to keep upcoming deadlines visible here.',
      };
    case 'completed':
      return {
        title: 'No completed tasks yet',
        subtitle:
          'Checking off a task marks it complete and rolls it into today’s Work Journal.',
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
      <div className="space-y-2.5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-xl skeleton-shimmer border border-border" />
        ))}
      </div>
    );
  }

  if (reminders.length === 0) {
    const msg = getEmptyMessage(filter);
    return (
      <div className="rounded-xl bg-surface border border-border py-12 px-6 text-center space-y-1.5 shadow-sm">
        <h2 className="font-heading text-[16px] font-semibold text-foreground">{msg.title}</h2>
        <p className="text-[14px] text-foreground-muted max-w-sm mx-auto leading-relaxed">
          {msg.subtitle}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-surface border border-border divide-y divide-border overflow-hidden shadow-sm">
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
