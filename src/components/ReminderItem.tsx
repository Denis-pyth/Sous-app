import { Link } from 'react-router-dom';
import {
  Star,
  Trash2,
  Pencil,
  CalendarPlus,
  BookOpen,
  Check,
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

function formatDate(date: string | null): { text: string; isTodayOrPast: boolean } {
  if (!date) return { text: '', isTodayOrPast: false };
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { text: date, isTodayOrPast: false };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (d.getTime() < today.getTime()) return { text: date, isTodayOrPast: true };
  if (d.getTime() === today.getTime()) return { text: 'Today', isTodayOrPast: true };
  if (d.getTime() === tomorrow.getTime()) return { text: 'Tomorrow', isTodayOrPast: false };

  return {
    text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    isTodayOrPast: false,
  };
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
  const due = formatDate(reminder.due_date);
  const timeStr = formatTime(reminder.due_time);
  const fromJournal = reminder.source === 'work_capture' || Boolean(reminder.work_log_id);

  return (
    <div
      className={`group flex items-start gap-3 py-3.5 px-1 transition-opacity duration-150 ${
        completed ? 'opacity-50' : ''
      }`}
    >
      {/* Circular Interactive Check-Circle */}
      <button
        type="button"
        onClick={() => onToggleComplete(reminder.id, !completed)}
        aria-label={
          completed
            ? `Mark "${reminder.title}" as incomplete`
            : `Mark "${reminder.title}" as complete`
        }
        aria-pressed={completed}
        className={`mt-0.5 w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer ${
          completed
            ? 'bg-accent border-accent text-cta-fg'
            : 'border-check-ring hover:border-accent hover:bg-accent-bg'
        }`}
      >
        {completed && <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />}
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p
          className={`text-[14px] leading-snug ${
            completed ? 'line-through text-ink-muted' : 'text-ink font-medium'
          }`}
        >
          {reminder.title}
        </p>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[12px] text-ink-muted">
          {(due.text || timeStr) && (
            <span
              className={`sekh-tabular ${
                !completed && due.isTodayOrPast ? 'text-accent font-medium' : 'text-ink-muted'
              }`}
            >
              {due.text}
              {due.text && timeStr ? ` · ${timeStr}` : timeStr}
            </span>
          )}

          {completed && (
            <span>Completed · Auto-logged to Today&apos;s Journal</span>
          )}

          {fromJournal && !completed && (
            <Link
              to={
                reminder.work_log_id
                  ? `/journal?entry=${encodeURIComponent(reminder.work_log_id)}`
                  : '/journal'
              }
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent transition-colors"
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
            className="inline-flex items-center justify-center gap-1.5 h-7 px-1.5 sm:px-2.5 rounded-[6px] border border-line bg-surface hover:border-line-focus text-[11.5px] font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Add to Google Calendar"
            title="Add to Google Calendar"
          >
            <CalendarPlus
              className={`w-3.5 h-3.5 sm:w-3 sm:h-3 text-accent ${
                isPushingCalendar ? 'animate-pulse' : ''
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {isPushingCalendar ? 'Syncing…' : 'Calendar'}
            </span>
          </button>
        )}

        {!completed && (
          <button
            type="button"
            onClick={() => onToggleImportant(reminder.id, !reminder.is_important)}
            className={`p-1.5 rounded-[6px] hover:bg-surface-2 transition-colors cursor-pointer ${
              reminder.is_important
                ? 'text-accent'
                : 'text-ink-muted hover:text-ink'
            }`}
            aria-label={reminder.is_important ? 'Remove priority' : 'Mark as priority'}
            title={reminder.is_important ? 'Priority' : 'Mark as priority'}
          >
            <Star
              className="w-3.5 h-3.5"
              fill={reminder.is_important ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        )}

        <button
          type="button"
          onClick={() => onEdit(reminder)}
          className="p-1.5 rounded-[6px] text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
          aria-label="Edit reminder"
          title="Edit reminder"
        >
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onDelete(reminder.id)}
          className="p-1.5 rounded-[6px] text-ink-muted hover:text-danger hover:bg-danger-bg transition-colors cursor-pointer"
          aria-label="Delete reminder"
          title="Delete reminder"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
