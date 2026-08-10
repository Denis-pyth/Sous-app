import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import type { Reminder } from '../lib/supabase';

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
  const dialogRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  // Focus the title field on open; lock body scroll; return focus on close
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLInputElement>('input')?.focus();

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  // Escape to close + focus trap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute('disabled'));
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const canSave = title.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    onSave(reminder.id, {
      title: title.trim(),
      due_date: dueDate || null,
      due_time: dueTime || null,
    });
    onClose();
  };

  return createPortal(
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-reminder-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2 }}
    >
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[8px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { y: 48, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { y: 24, opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.32, 0.72, 0, 1] }}
        className="relative w-full sm:max-w-lg bg-surface-elevated rounded-t-2xl sm:rounded-2xl border border-border shadow-lg p-6 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="edit-reminder-title" className="text-lg font-semibold text-foreground">
            Edit reminder
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 -m-1.5 rounded-lg text-foreground-muted hover:text-foreground hover:bg-surface transition-colors duration-150 cursor-pointer"
            aria-label="Close editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <label htmlFor="edit-title" className="sr-only">
          What do you need to remember?
        </label>
        <input
          id="edit-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
          }}
          placeholder="What do you need to remember?"
          className="w-full bg-surface border border-border rounded-lg px-4 py-3 text-[15px] text-foreground placeholder:text-foreground-muted outline-none focus:border-primary transition-colors duration-200 mb-4"
        />

        <div className="flex items-center gap-2 mb-6">
          <div className="flex-1">
            <label htmlFor="edit-date" className="sr-only">
              Due date
            </label>
            <input
              id="edit-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2.5 text-[13px] text-foreground outline-none focus:border-primary transition-colors duration-200 cursor-pointer"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="edit-time" className="sr-only">
              Due time
            </label>
            <input
              id="edit-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2.5 text-[13px] text-foreground outline-none focus:border-primary transition-colors duration-200 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-lg border border-border text-[14px] font-medium text-foreground hover:bg-surface transition-colors duration-150 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="flex-1 py-2.5 rounded-lg bg-primary text-white text-[14px] font-semibold transition-all duration-150 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
