import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, ListTodo, Plus } from 'lucide-react';
import { FilterTabs, type ReminderFilterKey } from '../components/FilterTabs';
import { ReminderList } from '../components/ReminderList';
import { AddReminderBar } from '../components/AddReminderBar';
import { EditReminderModal, type ReminderUpdates } from '../components/EditReminderModal';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import { supabase } from '../lib/supabase';
import type { Reminder } from '../lib/supabase';

const todayStr = new Date().toISOString().split('T')[0];
const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const upcomingStr = new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0];

const DEFAULT_SEED_REMINDERS: Reminder[] = [
  {
    id: 'seed-rem-1',
    user_id: 'guest',
    title: 'Review final revised inventory audits with site managers',
    type: 'standard',
    due_date: todayStr,
    due_time: '10:00:00',
    is_important: true,
    is_completed: false,
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'seed-rem-2',
    user_id: 'guest',
    title: 'Follow up on client approval for commercial lease agreement terms',
    type: 'standard',
    due_date: tomorrowStr,
    due_time: '14:30:00',
    is_important: false,
    is_completed: false,
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'seed-rem-3',
    user_id: 'guest',
    title: 'Obtain municipal permit certification for Phase 2 implementation',
    type: 'standard',
    due_date: upcomingStr,
    due_time: null,
    is_important: true,
    is_completed: false,
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'seed-rem-4',
    user_id: 'guest',
    title: 'Distribute revised contractor schedule to field crew',
    type: 'standard',
    due_date: upcomingStr,
    due_time: null,
    is_important: false,
    is_completed: false,
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function Reminders() {
  const [filter, setFilter] = useState<ReminderFilterKey>('all');
  const { rollCompletedTaskIntoJournal } = useWorkJournal();
  const [justRolledTask, setJustRolledTask] = useState<string | null>(null);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);

  const [reminders, setReminders] = useState<Reminder[]>(() => {
    try {
      const stored = localStorage.getItem('sous_local_reminders');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_SEED_REMINDERS;
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveLocalReminders = useCallback((items: Reminder[]) => {
    setReminders(items);
    try {
      localStorage.setItem('sous_local_reminders', JSON.stringify(items));
    } catch {
      // ignore
    }
  }, []);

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
      // Magically roll into Today's Proof of Work Journal!
      rollCompletedTaskIntoJournal(target.title);
      setJustRolledTask(target.title);
      setTimeout(() => setJustRolledTask(null), 5000);
    }

    try {
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      if (session?.user) {
        await supabase
          .from('reminders')
          .update({
            is_completed: completed,
            completed_at: completed ? new Date().toISOString() : null,
          })
          .eq('id', id);
      }
    } catch {
      // offline / guest resilient fallback
    }
  };

  const handleToggleImportant = async (id: string, important: boolean) => {
    const updated = reminders.map((r) => (r.id === id ? { ...r, is_important: important } : r));
    saveLocalReminders(updated);

    try {
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      if (session?.user) {
        await supabase
          .from('reminders')
          .update({ is_important: important })
          .eq('id', id);
      }
    } catch {
      // offline / guest resilient fallback
    }
  };

  const handleDelete = async (id: string) => {
    const updated = reminders.filter((r) => r.id !== id);
    saveLocalReminders(updated);
    try {
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      if (session?.user) {
        await supabase.from('reminders').delete().eq('id', id);
      }
    } catch {
      // offline / guest resilient fallback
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
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      if (session?.user) {
        await supabase
          .from('reminders')
          .insert({
            ...newReminder,
            user_id: session.user.id,
          });
      }
    } catch {
      // offline / guest resilient fallback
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
  };

  // Filtered view
  const filteredReminders = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    switch (filter) {
      case 'all':
        return reminders.filter((r) => !r.is_completed);
      case 'today':
        return reminders.filter((r) => !r.is_completed && (!r.due_date || r.due_date <= today));
      case 'tomorrow':
        return reminders.filter((r) => !r.is_completed && r.due_date === tomorrow);
      case 'scheduled':
        return reminders.filter((r) => !r.is_completed && r.due_date && r.due_date > tomorrow);
      case 'completed':
        return reminders.filter((r) => r.is_completed);
    }
  }, [reminders, filter]);

  return (
    <div className="flex flex-col min-h-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <header className="mb-6 space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Actionable Next Steps
          </h1>
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-surface-elevated text-foreground-muted border border-border">
            Task Queue
          </span>
        </div>
        <p className="text-[14px] text-foreground-muted">
          Manage priorities extracted from daily logs. Checking off a task automatically rolls it into today’s Journal evidence.
        </p>
      </header>

      {/* Auto-Rolled into Journal Notification Banner */}
      {justRolledTask && (
        <div className="mb-4 flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs animate-in fade-in-50 duration-200">
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              <strong>"{justRolledTask}"</strong> rolled into today’s Journal evidence!
            </span>
          </div>
          <Link
            to="/journal"
            className="flex items-center gap-1 font-semibold text-primary hover:underline shrink-0 ml-2"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>View Timeline →</span>
          </Link>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="mb-4">
        <FilterTabs activeFilter={filter} onFilterChange={setFilter} reminders={reminders} />
      </div>

      {/* Reminder List */}
      <div className="flex-1">
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20">
            {error}
          </div>
        )}
        <ReminderList
          reminders={filteredReminders}
          loading={loading}
          filter={filter}
          onToggleComplete={handleToggleComplete}
          onToggleImportant={handleToggleImportant}
          onDelete={handleDelete}
          onEdit={(r) => setEditingReminder(r)}
        />
      </div>

      {/* Add Reminder Bar */}
      <div className="mt-6 sticky bottom-20 md:bottom-6">
        <AddReminderBar onAdd={handleAdd} />
      </div>

      {/* Edit Reminder Modal */}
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
