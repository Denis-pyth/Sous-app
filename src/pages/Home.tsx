import { useState, useEffect, useCallback } from 'react';
import { FilterTabs } from '../components/FilterTabs';
import { ReminderList } from '../components/ReminderList';
import { AddReminderBar } from '../components/AddReminderBar';
import { supabase } from '../lib/supabase';
import type { Reminder } from '../lib/supabase';

export type FilterKey = 'today' | 'scheduled' | 'important' | 'completed';

export function Home() {
  const [filter, setFilter] = useState<FilterKey>('today');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReminders = useCallback(async () => {
    setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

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
      setError("We couldn't load your reminders — try pulling down to refresh.");
    } else {
      setReminders(data || []);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    fetchReminders();
  }, [fetchReminders]);

  const handleToggleComplete = async (id: string, completed: boolean) => {
    // Optimistic update
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              is_completed: completed,
              completed_at: completed ? new Date().toISOString() : null,
            }
          : r
      )
    );

    const { error: updateError } = await supabase
      .from('reminders')
      .update({
        is_completed: completed,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq('id', id);

    if (updateError) {
      setError("We couldn't save that change — try again?");
      fetchReminders(); // Revert on error
    }
  };

  const handleToggleImportant = async (id: string, important: boolean) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, is_important: important } : r))
    );

    await supabase
      .from('reminders')
      .update({ is_important: important })
      .eq('id', id);
  };

  const handleDelete = async (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
    await supabase.from('reminders').delete().eq('id', id);
  };

  const handleAdd = async (title: string, dueDate?: string, dueTime?: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const newReminder: Partial<Reminder> = {
      user_id: user.id,
      title,
      type: 'standard',
      due_date: dueDate || null,
      due_time: dueTime || null,
    };

    const { data, error: insertError } = await supabase
      .from('reminders')
      .insert(newReminder)
      .select()
      .single();

    if (insertError) {
      setError("We couldn't add that reminder — try again?");
    } else if (data) {
      setReminders((prev) => [data, ...prev]);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <header className="px-5 pt-12 pb-4">
        <h1 className="text-2xl font-bold text-foreground">Sous</h1>
      </header>

      {/* Filter Tabs */}
      <FilterTabs activeFilter={filter} onFilterChange={setFilter} reminders={reminders} />

      {/* Reminder List */}
      <div className="flex-1 px-5">
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive-muted text-destructive text-sm">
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
      <AddReminderBar onAdd={handleAdd} />
    </div>
  );
}
