import { useState, useEffect, useCallback } from 'react';
import { FilterTabs } from '../components/FilterTabs';
import { ReminderList } from '../components/ReminderList';
import { AddReminderBar } from '../components/AddReminderBar';
import { supabase } from '../lib/supabase';
import type { Reminder } from '../lib/supabase';

export type FilterKey = 'today' | 'scheduled' | 'important' | 'completed';

export function Reminders() {
  const [filter, setFilter] = useState<FilterKey>('today');
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    try {
      const stored = localStorage.getItem('sous_local_reminders');
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    return [];
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReminders = useCallback(async () => {
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        // Guest mode: load from localStorage
        const stored = localStorage.getItem('sous_local_reminders');
        if (stored) {
          setReminders(JSON.parse(stored));
        }
        setLoading(false);
        return;
      }

      let query = supabase.from('reminders').select('*').eq('user_id', user.id);
      const today = new Date().toISOString().split('T')[0];

      switch (filter) {
        case 'today':
          query = query
            .eq('is_completed', false)
            .or(`due_date.is.null,due_date.lte.${today}`)
            .order('due_date', { ascending: true });
          break;
        case 'scheduled':
          query = query.eq('is_completed', false).gt('due_date', today).order('due_date', { ascending: true });
          break;
        case 'important':
          query = query.eq('is_important', true).eq('is_completed', false).order('created_at', { ascending: false });
          break;
        case 'completed':
          query = query.eq('is_completed', true).order('completed_at', { ascending: false });
          break;
      }

      const { data, error: fetchError } = await query;
      if (fetchError) {
        // Fall back to local
        const stored = localStorage.getItem('sous_local_reminders');
        if (stored) setReminders(JSON.parse(stored));
      } else {
        setReminders(data || []);
      }
    } catch {
      // Fall back to local
      const stored = localStorage.getItem('sous_local_reminders');
      if (stored) setReminders(JSON.parse(stored));
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders]);

  const saveLocalReminders = (items: Reminder[]) => {
    setReminders(items);
    try {
      localStorage.setItem('sous_local_reminders', JSON.stringify(items));
    } catch {
      // ignore
    }
  };

  const handleToggleComplete = async (id: string, completed: boolean) => {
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

    try {
      await supabase
        .from('reminders')
        .update({
          is_completed: completed,
          completed_at: completed ? new Date().toISOString() : null,
        })
        .eq('id', id);
    } catch {
      // ignore
    }
  };

  const handleToggleImportant = async (id: string, important: boolean) => {
    const updated = reminders.map((r) => (r.id === id ? { ...r, is_important: important } : r));
    saveLocalReminders(updated);

    try {
      await supabase
        .from('reminders')
        .update({ is_important: important })
        .eq('id', id);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    const updated = reminders.filter((r) => r.id !== id);
    saveLocalReminders(updated);
    try {
      await supabase.from('reminders').delete().eq('id', id);
    } catch {
      // ignore
    }
  };

  const handleAdd = async (title: string, dueDate?: string, dueTime?: string) => {
    const newReminder: Reminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      user_id: 'guest',
      title,
      type: 'standard',
      due_date: dueDate || null,
      due_time: dueTime || null,
      is_important: false,
      is_completed: false,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    saveLocalReminders([newReminder, ...reminders]);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from('reminders')
          .insert({
            ...newReminder,
            user_id: user.id,
          });
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col min-h-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Actionable Reminders
        </h1>
        <p className="text-[14px] text-foreground-muted">
          Track next steps extracted from your braindump and schedule tasks for tomorrow.
        </p>
      </header>

      {/* Filter Tabs */}
      <FilterTabs activeFilter={filter} onFilterChange={setFilter} reminders={reminders} />

      {/* Reminder List */}
      <div className="flex-1 mt-4">
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20">
            {error}
          </div>
        )}
        <ReminderList
          reminders={reminders}
          loading={loading}
          filter={filter}
          onToggleComplete={handleToggleComplete}
          onToggleImportant={handleToggleImportant}
          onDelete={handleDelete}
        />
      </div>

      {/* Add Reminder Bar */}
      <div className="mt-6">
        <AddReminderBar onAdd={handleAdd} />
      </div>
    </div>
  );
}
