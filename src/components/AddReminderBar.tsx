import { useState } from 'react';
import { Plus, Calendar, Clock } from 'lucide-react';

interface AddReminderBarProps {
  onAdd: (title: string, dueDate?: string, dueTime?: string) => void;
}

export function AddReminderBar({ onAdd }: AddReminderBarProps) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAdd(trimmed, dueDate || undefined, dueTime || undefined);
    setTitle('');
    setDueDate('');
    setDueTime('');
    setShowSchedule(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl bg-surface border border-border focus-within:border-border-focus p-3.5 shadow-sm space-y-3 transition-colors"
    >
      <div className="flex items-center gap-2.5">
        <Plus className="w-4 h-4 text-primary shrink-0 ml-1" aria-hidden="true" />
        <label htmlFor="new-reminder-title" className="sr-only">
          Add a reminder or next step
        </label>
        <input
          id="new-reminder-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a reminder or next step…"
          className="flex-1 min-w-0 bg-transparent text-[15px] text-foreground placeholder:text-foreground-muted/70 outline-none py-1"
        />

        <button
          type="button"
          onClick={() => setShowSchedule((prev) => !prev)}
          aria-expanded={showSchedule}
          aria-label="Set due date and time"
          className={`p-2 rounded-lg border text-[13px] transition-colors cursor-pointer shrink-0 ${
            showSchedule || dueDate
              ? 'bg-primary-subtle border-primary-border text-primary'
              : 'border-border bg-surface hover:bg-surface-elevated text-foreground-muted'
          }`}
        >
          <Calendar className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="submit"
          disabled={!title.trim()}
          className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
        >
          Add
        </button>
      </div>

      {showSchedule && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-border">
          <div className="flex items-center gap-2">
            <label htmlFor="new-reminder-date" className="text-[13px] text-foreground-muted shrink-0">
              Date
            </label>
            <input
              id="new-reminder-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="flex-1 h-9 px-3 rounded-lg bg-background border border-border text-[13px] text-foreground cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="new-reminder-time"
              className="inline-flex items-center gap-1 text-[13px] text-foreground-muted shrink-0"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Time</span>
            </label>
            <input
              id="new-reminder-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="flex-1 h-9 px-3 rounded-lg bg-background border border-border text-[13px] text-foreground cursor-pointer"
            />
          </div>
        </div>
      )}
    </form>
  );
}
