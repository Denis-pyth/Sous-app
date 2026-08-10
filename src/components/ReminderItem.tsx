import { useState } from 'react';
import { Star, Trash2, Utensils, Moon, Pencil } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Reminder } from '../lib/supabase';

interface ReminderItemProps {
  reminder: Reminder;
  onToggleComplete: (id: string, completed: boolean) => void;
  onToggleImportant: (id: string, important: boolean) => void;
  onDelete: (id: string) => void;
  onEdit: (reminder: Reminder) => void;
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
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="overflow-hidden mb-2"
        >
          <div
            onClick={() => onEdit(reminder)}
            className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border border-border transition-all duration-200 cursor-pointer ${
              completed ? 'opacity-50' : 'bg-surface hover:bg-surface-elevated active:bg-surface-elevated'
            }`}
          >
            {/* Checkbox */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleCheck();
              }}
              className={`shrink-0 w-[22px] h-[22px] rounded-md border-2 flex items-center justify-center transition-all duration-200 cursor-pointer ${
                completed
                  ? 'bg-primary border-primary'
                  : 'border-foreground-muted/40 hover:border-primary'
              }`}
              aria-label={completed ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {completed && (
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M1 6l3 3 7-7" />
                </svg>
              )}
            </button>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {reminder.type === 'meal' && (
                  <Utensils className="w-3.5 h-3.5 text-primary shrink-0" />
                )}
                {reminder.type === 'sleep_wake' && (
                  <Moon className="w-3.5 h-3.5 text-primary shrink-0" />
                )}
                <span
                  className={`text-[15px] font-medium truncate ${
                    completed
                      ? 'line-through text-foreground-muted'
                      : 'text-foreground'
                  }`}
                >
                  {reminder.title}
                </span>
              </div>
              {(dateStr || timeStr) && (
                <p className="text-[13px] text-foreground-muted mt-0.5">
                  {dateStr}
                  {dateStr && timeStr ? ' · ' : ''}
                  {timeStr}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(reminder);
                }}
                className="p-1.5 rounded-lg text-foreground-muted hover:text-primary transition-colors duration-150 cursor-pointer"
                aria-label="Edit reminder"
                title="Edit reminder"
              >
                <Pencil className="w-4 h-4" />
              </button>
              {!completed && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleImportant(reminder.id, !reminder.is_important);
                    }}
                    className={`p-1.5 rounded-lg transition-colors duration-150 cursor-pointer ${
                      reminder.is_important
                        ? 'text-warning'
                        : 'text-foreground-muted hover:text-foreground'
                    }`}
                    aria-label={
                      reminder.is_important
                        ? 'Remove importance'
                        : 'Mark as important'
                    }
                  >
                    <Star
                      className="w-4 h-4"
                      fill={reminder.is_important ? 'currentColor' : 'none'}
                    />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete();
                    }}
                    className="p-1.5 rounded-lg text-foreground-muted hover:text-destructive transition-colors duration-150 cursor-pointer"
                    aria-label="Delete reminder"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
