import { useState } from 'react';
import { Star, Trash2, Pencil, CheckCircle2, Calendar, CalendarPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Reminder } from '../lib/supabase';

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
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const display = hour % 12 || 12;
  return `${display}:${m} ${ampm}`;
}

function formatDate(date: string | null): string {
  if (!date) return '';
  const d = new Date(date + 'T00:00:00');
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
  const [removing, setRemoving] = useState(false);
  const completed = reminder.is_completed;

  const handleCheck = () => {
    if (!completed) {
      onToggleComplete(reminder.id, true);
    } else {
      onToggleComplete(reminder.id, false);
    }
  };

  const handleDelete = () => {
    setRemoving(true);
    setTimeout(() => onDelete(reminder.id), 300);
  };

  const dateStr = formatDate(reminder.due_date);
  const timeStr = formatTime(reminder.due_time);

  return (
    <AnimatePresence>
      {!removing && (
        <motion.div
          initial={false}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="overflow-hidden mb-2"
        >
          <div
            onClick={() => onEdit(reminder)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border border-border transition-all duration-150 cursor-pointer ${
              completed
                ? 'opacity-65 bg-surface/40 hover:bg-surface/60'
                : 'bg-surface hover:bg-surface-elevated active:bg-surface-elevated'
            }`}
          >
            {/* Checkbox */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCheck();
              }}
              className={`shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-150 cursor-pointer ${
                completed
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : 'border-border hover:border-primary'
              }`}
              aria-label={completed ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {completed && (
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M1 6l3 3 7-7" />
                </svg>
              )}
            </button>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[14px] font-medium leading-snug ${
                    completed
                      ? 'line-through text-foreground-muted'
                      : 'text-foreground'
                  }`}
                >
                  {reminder.title}
                </span>

                {/* Evidence Rolled Badge */}
                {completed && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    Rolled into Journal
                  </span>
                )}
              </div>

              {(dateStr || timeStr) && (
                <div className="flex items-center gap-1 text-xs text-foreground-muted mt-1">
                  <Calendar className="w-3 h-3 text-foreground-muted/70" />
                  <span>
                    {dateStr}
                    {dateStr && timeStr ? ' · ' : ''}
                    {timeStr}
                  </span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 shrink-0">
              {!completed && onPushToCalendar && (
                <button
                  type="button"
                  disabled={isPushingCalendar}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPushToCalendar(reminder);
                  }}
                  className="p-1.5 rounded-md text-foreground-muted hover:text-primary transition-colors cursor-pointer disabled:opacity-40"
                  aria-label="Push reminder to Google Calendar"
                  title="Push to Google Calendar"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(reminder);
                }}
                className="p-1.5 rounded-md text-foreground-muted hover:text-foreground transition-colors cursor-pointer"
                aria-label="Edit reminder"
                title="Edit reminder"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>

              {!completed && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleImportant(reminder.id, !reminder.is_important);
                  }}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    reminder.is_important
                      ? 'text-amber-400'
                      : 'text-foreground-muted hover:text-foreground'
                  }`}
                  aria-label={
                    reminder.is_important
                      ? 'Remove importance'
                      : 'Mark as important'
                  }
                  title={reminder.is_important ? 'Important' : 'Mark important'}
                >
                  <Star
                    className="w-3.5 h-3.5"
                    fill={reminder.is_important ? 'currentColor' : 'none'}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete();
                }}
                className="p-1.5 rounded-md text-foreground-muted hover:text-destructive transition-colors cursor-pointer"
                aria-label="Delete reminder"
                title="Delete reminder"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
