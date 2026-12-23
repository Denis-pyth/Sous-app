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
      className="rounded-[10px] bg-surface border border-line focus-within:border-accent px-3.5 py-2.5 space-y-2.5 transition-colors"
    >
      <div className="flex items-center gap-2.5">
        <Plus className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
        <label htmlFor="new-reminder-title" className="sr-only">
          Add a reminder or next step
        </label>
        <input
          id="new-reminder-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a reminder or next step…"
          className="flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-muted outline-none py-1"
        />

        <button
          type="button"
          onClick={() => setShowSchedule((prev) => !prev)}
          aria-expanded={showSchedule}
          aria-label="Set due date and time"
          className={`h-8 px-2.5 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
            showSchedule || dueDate
              ? 'bg-accent-bg border-accent-border text-accent'
              : 'border-line bg-surface hover:bg-surface-2 text-ink-secondary'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{dueDate ? dueDate : 'Due date'}</span>
        </button>

        <button
          type="submit"
          disabled={!title.trim()}
          className="h-8 px-3.5 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12.5px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      {showSchedule && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-line-subtle">
          <div className="flex items-center gap-2">
            <label htmlFor="new-reminder-date" className="text-[12px] text-ink-muted shrink-0">
              Date
            </label>
            <input
              id="new-reminder-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="flex-1 h-8 px-2.5 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="new-reminder-time"
              className="inline-flex items-center gap-1 text-[12px] text-ink-muted shrink-0"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Time</span>
            </label>
            <input
              id="new-reminder-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="flex-1 h-8 px-2.5 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink cursor-pointer"
            />
          </div>
        </div>
      )}
    </form>
  );
}
