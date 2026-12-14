import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ListTodo, Plus, Calendar } from 'lucide-react';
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
    <div className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-5 py-3.5 bg-surface-subtle border-b border-border">
        <div className="flex items-center gap-2">
          <ListTodo className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="font-heading text-[15px] font-semibold text-foreground tabular-nums">
            Extracted next steps ({todos.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="text-[13px] text-foreground-muted hover:text-foreground font-medium cursor-pointer"
        >
          {allSelected ? 'Deselect all' : 'Select all'}
        </button>
      </div>

      <div className="divide-y divide-border px-5">
        {todos.map((todo, idx) => {
          const isSelected = selectedIndices.has(idx);
          const checkboxId = `extracted-todo-${idx}`;
          return (
            <label
              key={idx}
              htmlFor={checkboxId}
              className="flex items-start gap-3 py-3.5 cursor-pointer"
            >
              <input
                id={checkboxId}
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleIndex(idx)}
                className="mt-1 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0">
                <span
                  className={`block text-[14px] leading-snug ${
                    isSelected ? 'text-foreground font-medium' : 'text-foreground-muted'
                  }`}
                >
                  {todo.title}
                </span>
                {todo.due_date && (
                  <span className="inline-flex items-center gap-1 mt-1 text-[13px] text-foreground-muted tabular-nums">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Due {todo.due_date}
                  </span>
                )}
              </div>
            </label>
          );
        })}
      </div>

      <div className="px-5 py-3.5 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] text-foreground-muted tabular-nums">
          {selectedIndices.size} of {todos.length} selected
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {onPushSelectedToCalendar && (
            <button
              type="button"
              onClick={() => onPushSelectedToCalendar(selectedTodos)}
              disabled={selectedIndices.size === 0 || isPushingCalendar || isCalendarDone}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-foreground text-[13px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>
                {isCalendarDone
                  ? 'Added to Calendar'
                  : isPushingCalendar
                  ? 'Syncing…'
                  : 'Google Calendar'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onAddSelectedToReminders(selectedTodos)}
            disabled={selectedIndices.size === 0 || isAdding || isDone}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isDone ? 'Added to Reminders' : isAdding ? 'Adding…' : 'Add to Reminders'}
            </span>
          </button>
        </div>
      </div>

      {(error || calendarError) && (
        <div
          role="alert"
          className="px-5 py-3 bg-destructive-muted text-destructive text-[13px] border-t border-destructive/20 space-y-1"
        >
          {error && <p>{error}</p>}
          {calendarError && (
            <p>
              <strong>Google Calendar:</strong> {calendarError}{' '}
              <Link to="/settings" className="underline font-semibold ml-1">
                Connect in Settings →
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
