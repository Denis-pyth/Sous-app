import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ListTodo, Check, Plus, Calendar } from 'lucide-react';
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
  // Pre-select all todos initially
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

  const selectedTodos = useMemo(() => {
    return todos.filter((_, idx) => selectedIndices.has(idx));
  }, [todos, selectedIndices]);

  if (todos.length === 0) return null;

  return (
    <div className="rounded-2xl bg-surface border border-border overflow-hidden shadow-sm space-y-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-surface-elevated/40 border-b border-border">
        <div className="flex items-center gap-2">
          <ListTodo className="w-4 h-4 text-primary" />
          <span className="text-[13px] font-semibold text-foreground">
            Extracted Next Steps & Blockers ({todos.length})
          </span>
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="text-[12px] text-foreground-muted hover:text-foreground font-medium cursor-pointer"
        >
          {allSelected ? 'Deselect all' : 'Select all'}
        </button>
      </div>

      {/* Todo Items */}
      <div className="p-3 space-y-2">
        {todos.map((todo, idx) => {
          const isSelected = selectedIndices.has(idx);
          return (
            <div
              key={idx}
              onClick={() => toggleIndex(idx)}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-surface border-border shadow-xs'
                  : 'bg-surface-elevated/20 border-border/40 opacity-60'
              }`}
            >
              {/* Checkbox button */}
              <div
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-primary border-primary text-white'
                    : 'border-border bg-surface'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>

              {/* Title & metadata */}
              <div className="flex-1 min-w-0">
                <p className="text-[14px] text-foreground font-medium leading-snug">
                  {todo.title}
                </p>
                {todo.due_date && (
                  <span className="inline-flex items-center gap-1 mt-1 text-[11px] text-foreground-muted">
                    <Calendar className="w-3 h-3" />
                    Due {todo.due_date}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Action */}
      <div className="px-4 py-3 bg-surface-elevated/30 border-t border-border flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] text-foreground-muted">
          {selectedIndices.size} of {todos.length} selected
        </span>

        <div className="flex items-center gap-2">
          {onPushSelectedToCalendar && (
            <button
              type="button"
              onClick={() => onPushSelectedToCalendar(selectedTodos)}
              disabled={selectedIndices.size === 0 || isPushingCalendar || isCalendarDone}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-elevated text-foreground text-[12px] font-medium transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Add selected next steps to Google Calendar"
            >
              <Calendar className="w-3.5 h-3.5 text-foreground-muted" />
              <span>
                {isCalendarDone
                  ? 'Added to Calendar ✓'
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
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-[12px] font-semibold transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {isDone ? 'Added to Reminders ✓' : isAdding ? 'Adding…' : 'Add to Reminders'}
          </button>
        </div>
      </div>

      {(error || calendarError) && (
        <div className="px-4 py-2 bg-destructive/10 text-destructive text-xs border-t border-destructive/20 space-y-1">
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
