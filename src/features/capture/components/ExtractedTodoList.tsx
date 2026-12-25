import { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Calendar, Check, ArrowRight } from 'lucide-react';
import { InlineNotice } from '../../../components/InlineNotice';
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
  onDismissErrors?: () => void;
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
  onDismissErrors,
}: ExtractedTodoListProps) {
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(
    () => new Set(todos.map((_, i) => i))
  );
  const [savedIndices, setSavedIndices] = useState<Set<number>>(() => new Set());
  const lastSubmittedIndicesRef = useRef<number[]>([]);

  useEffect(() => {
    setSelectedIndices(new Set(todos.map((_, i) => i)));
    setSavedIndices(new Set());
    lastSubmittedIndicesRef.current = [];
  }, [todos]);

  useEffect(() => {
    if (isDone && lastSubmittedIndicesRef.current.length > 0) {
      setSavedIndices((prev) => {
        const next = new Set(prev);
        for (const idx of lastSubmittedIndicesRef.current) {
          next.add(idx);
        }
        return next;
      });
    }
  }, [isDone]);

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

  const unsavedSelectedEntries = useMemo(
    () =>
      todos
        .map((todo, idx) => ({ todo, idx }))
        .filter(({ idx }) => selectedIndices.has(idx) && !savedIndices.has(idx)),
    [todos, selectedIndices, savedIndices]
  );

  const handleSaveReminders = () => {
    if (unsavedSelectedEntries.length === 0 || isAdding) return;
    lastSubmittedIndicesRef.current = unsavedSelectedEntries.map((entry) => entry.idx);
    onAddSelectedToReminders(unsavedSelectedEntries.map((entry) => entry.todo));
  };

  const allSelectedSaved =
    (selectedIndices.size > 0 &&
      unsavedSelectedEntries.length === 0 &&
      savedIndices.size > 0) ||
    (isDone && unsavedSelectedEntries.length === 0 && selectedIndices.size > 0);

  const hasSavedAny = savedIndices.size > 0 || isDone;
  const savedCount = savedIndices.size || selectedIndices.size;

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
          const isSaved = savedIndices.has(idx);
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
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`block text-[13.5px] leading-snug ${
                      isSelected ? 'text-ink font-medium' : 'text-ink-muted'
                    }`}
                  >
                    {todo.title}
                  </span>
                  {isSaved && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-accent shrink-0 mt-0.5">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>Saved</span>
                    </span>
                  )}
                </div>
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
          onClick={handleSaveReminders}
          disabled={selectedIndices.size === 0 || isAdding || allSelectedSaved}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border text-[12.5px] font-semibold transition-colors ${
            allSelectedSaved
              ? 'bg-accent-bg border-accent-border text-accent cursor-default'
              : 'bg-surface border-line hover:border-line-focus text-ink disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
          }`}
        >
          {allSelectedSaved ? (
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Plus className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          )}
          <span>
            {allSelectedSaved
              ? 'Pushed to Reminders'
              : isAdding
              ? 'Saving…'
              : savedIndices.size > 0 && unsavedSelectedEntries.length > 0
              ? `Push ${unsavedSelectedEntries.length} more to Reminders`
              : 'Save to Reminders'}
          </span>
        </button>

        {onPushSelectedToCalendar && (
          <button
            type="button"
            onClick={() => onPushSelectedToCalendar(selectedTodos)}
            disabled={selectedIndices.size === 0 || isPushingCalendar || isCalendarDone}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border text-[12.5px] font-medium transition-colors ${
              isCalendarDone
                ? 'bg-accent-bg border-accent-border text-accent cursor-default'
                : 'bg-surface border-line hover:border-line-focus text-ink-secondary hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
            }`}
          >
            {isCalendarDone ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isCalendarDone
                ? 'Pushed to Calendar'
                : isPushingCalendar
                ? 'Syncing…'
                : 'Calendar'}
            </span>
          </button>
        )}
      </div>

      {hasSavedAny && !error && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-accent-bg border border-accent-border text-[12.5px] text-accent"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Saved {savedCount} {savedCount === 1 ? 'item' : 'items'} to Reminders.
            </span>
          </span>
          <Link
            to="/reminders"
            className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
          >
            <span>View Reminders</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </Link>
        </div>
      )}

      {(error || calendarError) && (
        <InlineNotice
          tone="error"
          onDismiss={onDismissErrors}
          autoDismissMs={9000}
          message={
            <>
              {error && <p>{error}</p>}
              {calendarError && (
                <p>
                  <strong className="font-medium text-ink">Google Calendar:</strong> {calendarError}{' '}
                  <Link to="/settings" className="text-accent font-medium hover:underline ml-1">
                    Settings →
                  </Link>
                </p>
              )}
            </>
          }
        />
      )}
    </div>
  );
}
