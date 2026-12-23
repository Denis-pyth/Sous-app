import { useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import {
  LOCAL_COUNTS_EVENT,
  REMINDERS_STORAGE_KEY,
  dedupeReminders,
  reminderDedupeKey,
} from '../../../lib/guestSync';
import type { TodoItem } from '../types';
import type { Reminder } from '../../../types/reminder';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface DispatchStatus {
  loading: boolean;
  done: boolean;
  error: string | null;
  url?: string | null;
  issueKey?: string | null;
}

export function useIntegrationDispatch() {
  const { isAuthenticated } = useAuth();
  const [notionStatus, setNotionStatus] = useState<DispatchStatus>({
    loading: false,
    done: false,
    error: null,
    url: null,
  });

  const [jiraStatus, setJiraStatus] = useState<DispatchStatus>({
    loading: false,
    done: false,
    error: null,
    url: null,
    issueKey: null,
  });

  const [slackStatus, setSlackStatus] = useState<DispatchStatus>({
    loading: false,
    done: false,
    error: null,
  });

  const [remindersStatus, setRemindersStatus] = useState<{
    loading: boolean;
    done: boolean;
    error: string | null;
  }>({
    loading: false,
    done: false,
    error: null,
  });

  const [calendarStatus, setCalendarStatus] = useState<DispatchStatus>({
    loading: false,
    done: false,
    error: null,
    url: null,
  });

  const pushToNotion = async (title: string, content: string) => {
    setNotionStatus({ loading: true, done: false, error: null, url: null });
    try {
      const response = await fetch(`${API_BASE_URL}/api/integrations/notion/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: `${title} — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
          content,
        }),
      }).catch(() => {
        throw new Error(`Cannot reach backend server at ${API_BASE_URL}. Ensure server is running.`);
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Notion sync failed with status ${response.status}`);
      }

      setNotionStatus({ loading: false, done: true, error: null, url: data.url });
      setTimeout(() => setNotionStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Notion push failed';
      setNotionStatus({ loading: false, done: false, error: msg, url: null });
    }
  };

  const pushToJira = async (title: string, content: string) => {
    setJiraStatus({ loading: true, done: false, error: null, url: null, issueKey: null });
    try {
      const response = await fetch(`${API_BASE_URL}/api/integrations/jira/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: `${title} (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`,
          content,
        }),
      }).catch(() => {
        throw new Error(`Cannot reach backend server at ${API_BASE_URL}. Ensure server is running.`);
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Jira sync failed with status ${response.status}`);
      }

      setJiraStatus({
        loading: false,
        done: true,
        error: null,
        url: data.url,
        issueKey: data.issueKey,
      });
      setTimeout(() => setJiraStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Jira push failed';
      setJiraStatus({ loading: false, done: false, error: msg, url: null, issueKey: null });
    }
  };

  const pushToSlack = async (title: string, content: string) => {
    setSlackStatus({ loading: true, done: false, error: null });
    try {
      const response = await fetch(`${API_BASE_URL}/api/integrations/slack/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: `${title} — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
          content,
        }),
      }).catch(() => {
        throw new Error(`Cannot reach backend server at ${API_BASE_URL}. Ensure server is running.`);
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Slack push failed with status ${response.status}`);
      }

      setSlackStatus({ loading: false, done: true, error: null });
      setTimeout(() => setSlackStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Slack push failed';
      setSlackStatus({ loading: false, done: false, error: msg });
    }
  };

  const addTodosToReminders = async (todos: TodoItem[]) => {
    if (todos.length === 0) return;
    setRemindersStatus({ loading: true, done: false, error: null });
    try {
      const existingRaw = localStorage.getItem(REMINDERS_STORAGE_KEY);
      const parsedExisting: Reminder[] = existingRaw ? JSON.parse(existingRaw) : [];
      const existing = dedupeReminders(parsedExisting);

      const nowIso = new Date().toISOString();
      const todayDate = nowIso.split('T')[0];

      const existingActiveKeys = new Set(
        existing.filter((r) => !r.is_completed).map((r) => reminderDedupeKey(r))
      );

      const freshTodos = todos.filter((todo) => {
        const key = reminderDedupeKey({
          title: todo.title,
          due_date: todo.due_date || todayDate,
          is_completed: false,
        });
        if (existingActiveKeys.has(key)) return false;
        existingActiveKeys.add(key);
        return true;
      });

      const newReminders: Reminder[] = freshTodos.map((todo, idx) => ({
        id: `rem-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        user_id: 'guest',
        title: todo.title,
        notes: null,
        due_date: todo.due_date || todayDate,
        due_time: null,
        is_important: false,
        is_completed: false,
        completed_at: null,
        source: 'work_capture',
        created_at: nowIso,
        updated_at: nowIso,
      }));

      const nextLocal = dedupeReminders([...newReminders, ...existing]);
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(nextLocal));
      window.dispatchEvent(new CustomEvent(LOCAL_COUNTS_EVENT));

      // Background sync only genuinely new todos to PostgreSQL when authenticated
      if (isAuthenticated && freshTodos.length > 0) {
        fetch(`${API_BASE_URL}/api/reminders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            items: freshTodos.map((t) => ({
              title: t.title,
              dueDate: t.due_date || todayDate,
              source: 'work_capture',
            })),
          }),
        })
          .then(async (res) => {
            if (!res.ok) return;
            const data = await res.json();
            if (!Array.isArray(data.reminders)) return;
            const savedByTitle = new Map<string, any>();
            for (const r of data.reminders) savedByTitle.set(r.title, r);
            const currentRaw = localStorage.getItem(REMINDERS_STORAGE_KEY);
            const current: Reminder[] = currentRaw ? JSON.parse(currentRaw) : [];
            const reconciled = current.map((item) => {
              const match = savedByTitle.get(item.title);
              if (match && item.id.startsWith('rem-')) {
                return { ...item, id: match.id, user_id: match.userId };
              }
              return item;
            });
            localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reconciled));
          })
          .catch(() => {
            // offline resilient
          });
      }

      setRemindersStatus({ loading: false, done: true, error: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add reminders';
      setRemindersStatus({ loading: false, done: false, error: msg });
    }
  };

  const pushTodosToCalendar = async (todos: TodoItem[]) => {
    if (todos.length === 0) return;
    setCalendarStatus({ loading: true, done: false, error: null, url: null });
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const response = await fetch(`${API_BASE_URL}/api/integrations/google-calendar/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          timeZone,
          items: todos.map((t) => ({
            title: t.title,
            dueDate: t.due_date || null,
          })),
        }),
      }).catch(() => {
        throw new Error(`Cannot reach backend server at ${API_BASE_URL}. Ensure server is running.`);
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Google Calendar sync failed (${response.status})`);
      }

      const firstUrl = data.events?.[0]?.url || data.url || null;
      setCalendarStatus({ loading: false, done: true, error: null, url: firstUrl });
      setTimeout(() => setCalendarStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Calendar push failed';
      setCalendarStatus({ loading: false, done: false, error: msg, url: null });
    }
  };

  const resetDispatchStatuses = () => {
    setNotionStatus({ loading: false, done: false, error: null, url: null });
    setJiraStatus({ loading: false, done: false, error: null, url: null, issueKey: null });
    setSlackStatus({ loading: false, done: false, error: null });
    setRemindersStatus({ loading: false, done: false, error: null });
    setCalendarStatus({ loading: false, done: false, error: null, url: null });
  };

  return {
    notionStatus,
    jiraStatus,
    slackStatus,
    remindersStatus,
    calendarStatus,
    pushToNotion,
    pushToJira,
    pushToSlack,
    addTodosToReminders,
    pushTodosToCalendar,
    resetDispatchStatuses,
  };
}
