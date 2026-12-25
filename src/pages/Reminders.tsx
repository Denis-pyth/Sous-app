import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, ExternalLink } from 'lucide-react';
import { FilterTabs, type ReminderFilterKey } from '../components/FilterTabs';
import { ReminderList } from '../components/ReminderList';
import { AddReminderBar } from '../components/AddReminderBar';
import { EditReminderModal, type ReminderUpdates } from '../components/EditReminderModal';
import { useAuth } from '../hooks/useAuth';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import {
  DATA_SYNCED_EVENT,
  REMINDERS_STORAGE_KEY,
  UUID_REGEX,
  dedupeReminders,
  reminderDedupeKey,
} from '../lib/guestSync';
import { toFriendlyError } from '../lib/friendlyError';
import { InlineNotice } from '../components/InlineNotice';
import type { Reminder } from '../types/reminder';
import type { ReminderDTO } from '../types/contracts';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function dtoToReminder(dto: ReminderDTO): Reminder {
  return {
    id: dto.id,
    user_id: dto.userId,
    work_log_id: dto.workLogId ?? null,
    title: dto.title,
    notes: dto.notes ?? null,
    is_important: dto.isImportant,
    due_date: dto.dueDate ?? null,
    due_time: dto.dueTime ?? null,
    is_completed: dto.isCompleted,
    completed_at: dto.completedAt ?? null,
    source: dto.source,
    created_at: dto.createdAt,
    updated_at: dto.updatedAt,
  };
}

export function Reminders() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [filter, setFilter] = useState<ReminderFilterKey>('all');
  const { rollCompletedTaskIntoJournal } = useWorkJournal();
  const [justRolledTask, setJustRolledTask] = useState<string | null>(null);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [pushingCalendarId, setPushingCalendarId] = useState<string | null>(null);
  const [calendarFeedback, setCalendarFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    url?: string;
  } | null>(null);

  const [reminders, setReminders] = useState<Reminder[]>(() => {
    try {
      const stored = localStorage.getItem(REMINDERS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const deduped = dedupeReminders(parsed);
          if (deduped.length !== parsed.length) {
            localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(deduped));
          }
          return deduped;
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  const saveLocalReminders = useCallback((items: Reminder[]) => {
    const deduped = dedupeReminders(items);
    setReminders(deduped);
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(deduped));
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
  }, []);

  const hydrateReminders = useCallback(async () => {
    if (authLoading || !isAuthenticated) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/reminders`, {
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { reminders?: ReminderDTO[] };
      if (!Array.isArray(data.reminders)) return;

      const serverReminders = data.reminders.map(dtoToReminder);
      setReminders((localItems) => {
        const serverIds = new Set(serverReminders.map((r) => r.id));
        const unsyncedLocal = localItems.filter(
          (r) => !UUID_REGEX.test(r.id) && !serverIds.has(r.id)
        );
        const merged = dedupeReminders([...unsyncedLocal, ...serverReminders]);
        try {
          localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
    } catch {
      // Offline / local-first mode
    }
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      try {
        const stored = localStorage.getItem(REMINDERS_STORAGE_KEY);
        const parsed = stored ? JSON.parse(stored) : [];
        if (Array.isArray(parsed)) {
          const deduped = dedupeReminders(parsed);
          if (deduped.length !== parsed.length) {
            localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(deduped));
          }
          setReminders(deduped);
        }
      } catch {
        // ignore
      }
      return;
    }

    void hydrateReminders();
    const onSynced = () => {
      void hydrateReminders();
    };
    window.addEventListener(DATA_SYNCED_EVENT, onSynced);
    return () => {
      window.removeEventListener(DATA_SYNCED_EVENT, onSynced);
    };
  }, [authLoading, isAuthenticated, hydrateReminders]);

  const handleToggleComplete = async (id: string, completed: boolean) => {
    const target = reminders.find((r) => r.id === id);

    const updated = reminders.map((r) =>
      r.id === id
        ? {
            ...r,
            is_completed: completed,
            completed_at: completed ? new Date().toISOString() : null,
          }
        : r
    );
    saveLocalReminders(updated);

    if (completed && target) {
      rollCompletedTaskIntoJournal(target.title);
      setJustRolledTask(target.title);
      setTimeout(() => setJustRolledTask(null), 5000);
    }

    if (isAuthenticated && UUID_REGEX.test(id)) {
      fetch(`${API_BASE_URL}/api/reminders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isCompleted: completed }),
      }).catch(() => {});
    }
  };

  const handleToggleImportant = async (id: string, important: boolean) => {
    const updated = reminders.map((r) => (r.id === id ? { ...r, is_important: important } : r));
    saveLocalReminders(updated);

    if (isAuthenticated && UUID_REGEX.test(id)) {
      fetch(`${API_BASE_URL}/api/reminders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isImportant: important }),
      }).catch(() => {});
    }
  };

  const handleDelete = async (id: string) => {
    const updated = reminders.filter((r) => r.id !== id);
    saveLocalReminders(updated);

    if (isAuthenticated && UUID_REGEX.test(id)) {
      fetch(`${API_BASE_URL}/api/reminders/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      }).catch(() => {});
    }
  };

  const handleAdd = async (title: string, dueDate?: string, dueTime?: string) => {
    const normalizedKey = reminderDedupeKey({
      title,
      due_date: dueDate || null,
      is_completed: false,
    });
    if (reminders.some((r) => !r.is_completed && reminderDedupeKey(r) === normalizedKey)) {
      return;
    }

    const tempId = `rem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowIso = new Date().toISOString();
    const newReminder: Reminder = {
      id: tempId,
      user_id: 'guest',
      title,
      notes: null,
      due_date: dueDate || null,
      due_time: dueTime || null,
      is_important: false,
      is_completed: false,
      completed_at: null,
      source: 'manual',
      created_at: nowIso,
      updated_at: nowIso,
    };

    saveLocalReminders([newReminder, ...reminders]);

    if (isAuthenticated) {
      fetch(`${API_BASE_URL}/api/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title,
          dueDate: dueDate || null,
          dueTime: dueTime || null,
          source: 'manual',
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const saved = dtoToReminder((await res.json()) as ReminderDTO);
          setReminders((prev) => {
            const next = prev.map((r) => (r.id === tempId ? saved : r));
            try {
              localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        })
        .catch(() => {});
    }
  };

  const handleSaveEdit = (id: string, updates: ReminderUpdates) => {
    const updated = reminders.map((r) =>
      r.id === id
        ? {
            ...r,
            title: updates.title,
            due_date: updates.due_date,
            due_time: updates.due_time,
            updated_at: new Date().toISOString(),
          }
        : r
    );
    saveLocalReminders(updated);

    if (isAuthenticated && UUID_REGEX.test(id)) {
      fetch(`${API_BASE_URL}/api/reminders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: updates.title,
          dueDate: updates.due_date,
          dueTime: updates.due_time,
        }),
      }).catch(() => {});
    }
  };

  const handlePushToCalendar = async (reminder: Reminder) => {
    setPushingCalendarId(reminder.id);
    setCalendarFeedback(null);
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const res = await fetch(`${API_BASE_URL}/api/integrations/google-calendar/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: reminder.title,
          notes: reminder.notes,
          dueDate: reminder.due_date,
          dueTime: reminder.due_time,
          timeZone,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        if (res.status === 401) {
          throw new Error('Sign in first to push reminders to Google Calendar.');
        }
        throw new Error(
          toFriendlyError(
            data.error,
            "Couldn't add that to Google Calendar right now. Check your connection in Settings."
          )
        );
      }
      setCalendarFeedback({
        type: 'success',
        message: `Added "${reminder.title}" to Google Calendar.`,
        url: data.url,
      });
    } catch (err) {
      setCalendarFeedback({
        type: 'error',
        message: toFriendlyError(
          err,
          "Couldn't add that to Google Calendar right now. Please try again."
        ),
      });
    } finally {
      setPushingCalendarId(null);
    }
  };

  const filteredReminders = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];

    const list = (() => {
      switch (filter) {
        case 'all':
          return reminders.filter((r) => !r.is_completed);
        case 'today':
          return reminders.filter((r) => !r.is_completed && (!r.due_date || r.due_date <= today));
        case 'scheduled':
          return reminders.filter((r) => !r.is_completed && Boolean(r.due_date));
        case 'completed':
          return reminders.filter((r) => r.is_completed);
      }
    })();

    if (filter !== 'completed') {
      return [...list].sort((a, b) => Number(b.is_important) - Number(a.is_important));
    }
    return list;
  }, [reminders, filter]);

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-8 py-6 lg:py-8 space-y-6">
      {/* Header: Reminders + Segmented Filter */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">
            Reminders
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-0.5">
            Completed tasks automatically roll into today&apos;s Work Journal.
          </p>
        </div>

        <FilterTabs activeFilter={filter} onFilterChange={setFilter} reminders={reminders} />
      </header>

      {/* Full-width Inline Quick-Add Bar */}
      <AddReminderBar onAdd={handleAdd} />

      {/* Auto-Rolled Notification */}
      {justRolledTask && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[8px] bg-accent-bg border border-accent-border text-[13px]"
        >
          <div className="flex items-center gap-2 text-accent font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>&ldquo;{justRolledTask}&rdquo;</strong> logged to today&apos;s Journal.
            </span>
          </div>
          <Link
            to="/journal"
            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Journal →</span>
          </Link>
        </div>
      )}

      {/* Calendar Push Feedback */}
      {calendarFeedback && (
        <InlineNotice
          tone={calendarFeedback.type === 'success' ? 'success' : 'error'}
          message={calendarFeedback.message}
          onDismiss={() => setCalendarFeedback(null)}
          autoDismissMs={calendarFeedback.type === 'success' ? 7000 : 8000}
          action={
            calendarFeedback.type === 'success' && calendarFeedback.url ? (
              <a
                href={calendarFeedback.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold underline whitespace-nowrap"
              >
                <span>Open event</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ) : calendarFeedback.type === 'error' ? (
              <Link
                to="/settings"
                className="text-[12px] font-semibold text-accent hover:underline whitespace-nowrap"
              >
                Settings →
              </Link>
            ) : undefined
          }
        />
      )}

      {/* Open Hairline-Divided Task List */}
      <ReminderList
        reminders={filteredReminders}
        loading={false}
        filter={filter}
        onToggleComplete={handleToggleComplete}
        onToggleImportant={handleToggleImportant}
        onDelete={handleDelete}
        onEdit={(r) => setEditingReminder(r)}
        onPushToCalendar={handlePushToCalendar}
        pushingCalendarId={pushingCalendarId}
      />

      {editingReminder && (
        <EditReminderModal
          reminder={editingReminder}
          onSave={handleSaveEdit}
          onClose={() => setEditingReminder(null)}
        />
      )}
    </div>
  );
}
