import { useState } from 'react';
import { supabase } from '../../../lib/supabase';
import type { TodoItem } from '../types';

async function getAccessToken(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated. Please sign in or refresh.');
  }
  return session.access_token;
}

export function useIntegrationDispatch() {
  const [notionStatus, setNotionStatus] = useState<{ loading: boolean; done: boolean; error: string | null }>({
    loading: false,
    done: false,
    error: null,
  });

  const [jiraStatus, setJiraStatus] = useState<{ loading: boolean; done: boolean; error: string | null }>({
    loading: false,
    done: false,
    error: null,
  });

  const [remindersStatus, setRemindersStatus] = useState<{ loading: boolean; done: boolean; error: string | null }>({
    loading: false,
    done: false,
    error: null,
  });

  const pushToNotion = async (title: string, content: string) => {
    setNotionStatus({ loading: true, done: false, error: null });
    try {
      const token = await getAccessToken();
      const response = await fetch(
        'https://oywloahxzzbekpcsueho.supabase.co/functions/v1/notion-push',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: title.slice(0, 60) + '…',
            content,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Notion sync failed with status ${response.status}`);
      }
      setNotionStatus({ loading: false, done: true, error: null });
      setTimeout(() => setNotionStatus((s) => ({ ...s, done: false })), 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Notion push failed';
      setNotionStatus({ loading: false, done: false, error: msg });
    }
  };

  const pushToJira = async (title: string, content: string) => {
    setJiraStatus({ loading: true, done: false, error: null });
    try {
      const token = await getAccessToken();
      const response = await fetch(
        'https://oywloahxzzbekpcsueho.supabase.co/functions/v1/jira-push',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: title.slice(0, 80),
            content,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Jira sync failed with status ${response.status}`);
      }
      setJiraStatus({ loading: false, done: true, error: null });
      setTimeout(() => setJiraStatus((s) => ({ ...s, done: false })), 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Jira push failed';
      setJiraStatus({ loading: false, done: false, error: msg });
    }
  };

  const addTodosToReminders = async (todos: TodoItem[]) => {
    if (todos.length === 0) return;
    setRemindersStatus({ loading: true, done: false, error: null });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const rows = todos.map((todo) => ({
        user_id: user.id,
        title: todo.title,
        type: 'standard' as const,
        due_date: todo.due_date || new Date().toISOString().split('T')[0],
        source: 'work_capture' as const,
      }));

      const { error } = await supabase.from('reminders').insert(rows);
      if (error) throw error;

      setRemindersStatus({ loading: false, done: true, error: null });
      setTimeout(() => setRemindersStatus((s) => ({ ...s, done: false })), 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add reminders';
      setRemindersStatus({ loading: false, done: false, error: msg });
    }
  };

  return {
    notionStatus,
    jiraStatus,
    remindersStatus,
    pushToNotion,
    pushToJira,
    addTodosToReminders,
  };
}
