import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Calendar } from 'lucide-react';
import type { TodoItem } from '../types';

interface ExtractedTodoListProps {
  todos: TodoItem[];
  onAddSelectedToReminders: (selected: TodoItem[]) => void;
  onPushSelectedToCalendar?: (selected: TodoItem[]) => void;
  isAdding: boolean;
  isDone: boolean;
  error?: string | null;
  isPushingCalendar?: boolean;
  isCalendarDone?: boolean;
  calendarError?: string | null;
}

export function ExtractedTodoList({
  todos,
  onAddSelectedToReminders,
  onPushSelectedToCalendar,
  isAdding,
  isDone,
  error,
  isPushingCalendar,
  isCalendarDone,
  calendarError,
}: ExtractedTodoListProps) {
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(
    () => new Set(todos.map((_, i) => i))
  );

  const toggleIndex = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const allSelected = selectedIndices.size === todos.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(todos.map((_, i) => i)));
    }
  };

  const selectedTodos = useMemo(
    () => todos.filter((_, idx) => selectedIndices.has(idx)),
    [todos, selectedIndices]
  );

  if (todos.length === 0) return null;

  return (
    <div className="space-y-2.5 pt-2 border-t border-line">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-ink">
          Extracted next steps{' '}
          <span className="sekh-tabular font-normal text-ink-muted ml-1">{todos.length}</span>
        </h2>

        <button
          type="button"
          onClick={toggleAll}
          className="text-[12px] text-ink-muted hover:text-ink font-medium cursor-pointer"
        >
          {allSelected ? 'Clear all' : 'Select all'}
        </button>
      </div>

      <div className="divide-y divide-line-subtle">
        {todos.map((todo, idx) => {
          const isSelected = selectedIndices.has(idx);
          const checkboxId = `extracted-todo-${idx}`;
          return (
            <label
              key={idx}
              htmlFor={checkboxId}
              className="flex items-start gap-2.5 py-2.5 cursor-pointer"
            >
              <input
                id={checkboxId}
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleIndex(idx)}
                className="mt-0.5 w-4 h-4 rounded accent-[var(--accent)] cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0">
                <span
                  className={`block text-[13.5px] leading-snug ${
                    isSelected ? 'text-ink font-medium' : 'text-ink-muted'
                  }`}
                >
                  {todo.title}
                </span>
                {todo.due_date && (
                  <span className="sekh-tabular inline-block mt-0.5 text-[11.5px] text-ink-muted">
                    Due {todo.due_date}
                  </span>
                )}
              </div>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onAddSelectedToReminders(selectedTodos)}
          disabled={selectedIndices.size === 0 || isAdding || isDone}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-surface border border-line hover:border-line-focus text-ink text-[12.5px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span>
            {isDone ? 'Saved to Reminders' : isAdding ? 'Saving…' : 'Save to Reminders'}
          </span>
        </button>

        {onPushSelectedToCalendar && (
          <button
            type="button"
            onClick={() => onPushSelectedToCalendar(selectedTodos)}
            disabled={selectedIndices.size === 0 || isPushingCalendar || isCalendarDone}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-surface border border-line hover:border-line-focus text-ink-secondary hover:text-ink text-[12.5px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isCalendarDone
                ? 'Added'
                : isPushingCalendar
                ? 'Syncing…'
                : 'Calendar'}
            </span>
          </button>
        )}
      </div>

      {(error || calendarError) && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-[8px] bg-danger-bg text-danger text-[12.5px] border border-danger/20 space-y-1"
        >
          {error && <p>{error}</p>}
          {calendarError && (
            <p>
              <strong>Google Calendar:</strong> {calendarError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Settings →
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
