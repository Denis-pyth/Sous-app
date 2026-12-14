import { useState } from 'react';
import { ModalDialog } from './ModalDialog';
import type { Reminder } from '../types/reminder';

export interface ReminderUpdates {
  title: string;
  due_date: string | null;
  due_time: string | null;
}

interface EditReminderModalProps {
  reminder: Reminder;
  onSave: (id: string, updates: ReminderUpdates) => void;
  onClose: () => void;
}

export function EditReminderModal({ reminder, onSave, onClose }: EditReminderModalProps) {
  const [title, setTitle] = useState(reminder.title);
  const [dueDate, setDueDate] = useState(reminder.due_date ?? '');
  const [dueTime, setDueTime] = useState(reminder.due_time ?? '');

  const canSave = title.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave(reminder.id, {
      title: title.trim(),
      due_date: dueDate || null,
      due_time: dueTime || null,
    });
    onClose();
  };

  return (
    <ModalDialog isOpen={true} onClose={onClose} title="Edit reminder" maxWidthClass="w-full max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="edit-reminder-title" className="block text-[13px] font-medium text-foreground">
            Task description
          </label>
          <input
            id="edit-reminder-title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to happen next?"
            className="w-full min-h-[44px] bg-background border border-border rounded-lg px-3.5 py-2.5 text-[15px] text-foreground focus:border-border-focus"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="edit-reminder-date" className="block text-[13px] font-medium text-foreground">
              Due date
            </label>
            <input
              id="edit-reminder-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[44px] bg-background border border-border rounded-lg px-3 py-2 text-[14px] text-foreground focus:border-border-focus cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edit-reminder-time" className="block text-[13px] font-medium text-foreground">
              Due time
            </label>
            <input
              id="edit-reminder-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="w-full min-h-[44px] bg-background border border-border rounded-lg px-3 py-2 text-[14px] text-foreground focus:border-border-focus cursor-pointer"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold disabled:opacity-40 cursor-pointer"
          >
            Save changes
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
