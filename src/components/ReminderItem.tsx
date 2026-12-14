import { Link } from 'react-router-dom';
import {
  Star,
  Trash2,
  Pencil,
  Calendar,
  CalendarPlus,
  BookOpen,
} from 'lucide-react';
import type { Reminder } from '../types/reminder';

interface ReminderItemProps {
  reminder: Reminder;
  onToggleComplete: (id: string, completed: boolean) => void;
  onToggleImportant: (id: string, important: boolean) => void;
  onDelete: (id: string) => void;
  onEdit: (reminder: Reminder) => void;
  onPushToCalendar?: (reminder: Reminder) => void;
  isPushingCalendar?: boolean;
}

function formatTime(time: string | null): string {
  if (!time) return '';
  const [h, m] = time.split(':');
  const hour = parseInt(h, 10);
  if (Number.isNaN(hour)) return time;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const display = hour % 12 || 12;
  return `${display}:${m} ${ampm}`;
}

function formatDate(date: string | null): string {
  if (!date) return '';
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (d.getTime() === today.getTime()) return 'Today';
  if (d.getTime() === tomorrow.getTime()) return 'Tomorrow';

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ReminderItem({
  reminder,
  onToggleComplete,
  onToggleImportant,
  onDelete,
  onEdit,
  onPushToCalendar,
  isPushingCalendar,
}: ReminderItemProps) {
  const completed = reminder.is_completed;
  const dateStr = formatDate(reminder.due_date);
  const timeStr = formatTime(reminder.due_time);
  const fromJournal = reminder.source === 'work_capture' || Boolean(reminder.work_log_id);

  return (
    <div
      className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
        completed ? 'bg-surface-subtle/60' : 'bg-surface hover:bg-surface-subtle/50'
      }`}
    >
      {/* Accessible Checkbox */}
      <div className="pt-0.5 shrink-0">
        <input
          type="checkbox"
          checked={completed}
          onChange={() => onToggleComplete(reminder.id, !completed)}
          aria-label={
            completed
              ? `Mark "${reminder.title}" as incomplete`
              : `Mark "${reminder.title}" as complete`
          }
          className="w-[18px] h-[18px] rounded accent-primary cursor-pointer"
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p
          className={`text-[15px] leading-snug ${
            completed ? 'line-through text-foreground-muted' : 'text-foreground font-medium'
          }`}
        >
          {reminder.title}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[13px] text-foreground-muted">
          {(dateStr || timeStr) && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {dateStr}
                {dateStr && timeStr ? ' · ' : ''}
                {timeStr}
              </span>
            </span>
          )}

          {reminder.is_important && !completed && (
            <span className="text-warning font-medium">High priority</span>
          )}

          {completed && <span className="text-success font-medium">Rolled into Journal</span>}

          {fromJournal && (
            <Link
              to={
                reminder.work_log_id
                  ? `/journal?entry=${encodeURIComponent(reminder.work_log_id)}`
                  : '/journal'
              }
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              <span>Source journal</span>
            </Link>
          )}
        </div>
      </div>

      {/* Row Actions */}
      <div className="flex items-center gap-1 shrink-0">
        {!completed && onPushToCalendar && (
          <button
            type="button"
            disabled={isPushingCalendar}
            onClick={() => onPushToCalendar(reminder)}
            className="p-2 rounded-lg text-foreground-muted hover:text-primary hover:bg-surface-elevated transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Add to Google Calendar"
            title="Add to Google Calendar"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {!completed && (
          <button
            type="button"
            onClick={() => onToggleImportant(reminder.id, !reminder.is_important)}
            className={`p-2 rounded-lg hover:bg-surface-elevated transition-colors cursor-pointer ${
              reminder.is_important
                ? 'text-warning'
                : 'text-foreground-muted hover:text-foreground'
            }`}
            aria-label={reminder.is_important ? 'Remove priority' : 'Mark as priority'}
            title={reminder.is_important ? 'High priority' : 'Mark as priority'}
          >
            <Star
              className="w-4 h-4"
              fill={reminder.is_important ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        )}

        <button
          type="button"
          onClick={() => onEdit(reminder)}
          className="p-2 rounded-lg text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
          aria-label="Edit reminder"
          title="Edit reminder"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onDelete(reminder.id)}
          className="p-2 rounded-lg text-foreground-muted hover:text-destructive hover:bg-destructive-muted transition-colors cursor-pointer"
          aria-label="Delete reminder"
          title="Delete reminder"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
