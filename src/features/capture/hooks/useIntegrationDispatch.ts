import { useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import {
  LOCAL_COUNTS_EVENT,
  REMINDERS_STORAGE_KEY,
  dedupeReminders,
  reminderDedupeKey,
} from '../../../lib/guestSync';
import { toFriendlyError } from '../../../lib/friendlyError';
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
        throw new Error("Couldn't reach Notion right now. Please try again in a moment.");
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) {
        if (response.status === 401) {
          throw new Error('Sign in first to push notes to Notion.');
        }
        throw new Error(
          toFriendlyError(
            data.error,
            "Couldn't save to Notion right now. Check your connection in Settings."
          )
        );
      }

      setNotionStatus({ loading: false, done: true, error: null, url: data.url });
      setTimeout(() => setNotionStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      setNotionStatus({
        loading: false,
        done: false,
        error: toFriendlyError(err, "Couldn't save to Notion right now. Please try again."),
        url: null,
      });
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
        throw new Error("Couldn't reach Jira right now. Please try again in a moment.");
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) {
        if (response.status === 401) {
          throw new Error('Sign in first to create Jira issues.');
        }
        throw new Error(
          toFriendlyError(
            data.error,
            "Couldn't create that Jira issue right now. Check your connection in Settings."
          )
        );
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
      setJiraStatus({
        loading: false,
        done: false,
        error: toFriendlyError(err, "Couldn't create that Jira issue right now. Please try again."),
        url: null,
        issueKey: null,
      });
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
        throw new Error("Couldn't reach Slack right now. Please try again in a moment.");
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) {
        if (response.status === 401) {
          throw new Error('Sign in first to post updates to Slack.');
        }
        throw new Error(
          toFriendlyError(
            data.error,
            "Couldn't post to Slack right now. Check your connection in Settings."
          )
        );
      }

      setSlackStatus({ loading: false, done: true, error: null });
      setTimeout(() => setSlackStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      setSlackStatus({
        loading: false,
        done: false,
        error: toFriendlyError(err, "Couldn't post to Slack right now. Please try again."),
      });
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
        throw new Error("Couldn't reach Google Calendar right now. Please try again in a moment.");
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) {
        if (response.status === 401) {
          throw new Error('Sign in first to push next steps to Google Calendar.');
        }
        throw new Error(
          toFriendlyError(
            data.error,
            "Couldn't add those to Google Calendar right now. Check your connection in Settings."
          )
        );
      }

      const firstUrl = data.events?.[0]?.url || data.url || null;
      setCalendarStatus({ loading: false, done: true, error: null, url: firstUrl });
      setTimeout(() => setCalendarStatus((s) => ({ ...s, done: false })), 8000);
    } catch (err) {
      setCalendarStatus({
        loading: false,
        done: false,
        error: toFriendlyError(
          err,
          "Couldn't add those to Google Calendar right now. Please try again."
        ),
        url: null,
      });
    }
  };

  const clearDispatchErrors = () => {
    setNotionStatus((s) => ({ ...s, error: null }));
    setJiraStatus((s) => ({ ...s, error: null }));
    setSlackStatus((s) => ({ ...s, error: null }));
    setRemindersStatus((s) => ({ ...s, error: null }));
    setCalendarStatus((s) => ({ ...s, error: null }));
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
    clearDispatchErrors,
    resetDispatchStatuses,
  };
}
