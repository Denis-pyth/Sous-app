import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mic, SquarePen, Plus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import {
  DATA_SYNCED_EVENT,
  REMINDERS_STORAGE_KEY,
  UUID_REGEX,
  dedupeReminders,
  reminderDedupeKey,
} from '../lib/guestSync';
import type { Reminder } from '../types/reminder';
import type { ReminderDTO } from '../types/contracts';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDueLabel(date: string | null, todayStr: string): { text: string; isTodayOrPast: boolean } {
  if (!date) return { text: '', isTodayOrPast: false };
  if (date <= todayStr) {
    return { text: date === todayStr ? 'Today' : `Due ${date}`, isTodayOrPast: true };
  }
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { text: date, isTodayOrPast: false };
  const tomorrow = new Date();
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.getTime() === tomorrow.getTime()) {
    return { text: 'Tomorrow', isTodayOrPast: false };
  }
  return {
    text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    isTodayOrPast: false,
  };
}

function loadLocalReminders(): Reminder[] {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? dedupeReminders(parsed) : [];
  } catch {
    return [];
  }
}

export function HomeOverview() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { logs, rollCompletedTaskIntoJournal } = useWorkJournal();
  const [reminders, setReminders] = useState<Reminder[]>(() => loadLocalReminders());
  const [addingReminder, setAddingReminder] = useState(false);
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const quickInputRef = useRef<HTMLInputElement>(null);

  const persistReminders = useCallback((items: Reminder[]) => {
    const deduped = dedupeReminders(items);
    setReminders(deduped);
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(deduped));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
  }, []);

  useEffect(() => {
    const refreshReminders = () => setReminders(loadLocalReminders());
    const onStorage = (e: StorageEvent) => {
      if (e.key === REMINDERS_STORAGE_KEY) {
        refreshReminders();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(DATA_SYNCED_EVENT, refreshReminders);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(DATA_SYNCED_EVENT, refreshReminders);
    };
  }, []);

  // V / N keyboard shortcuts (disabled inside inputs, textareas, dialogs, or with modifiers)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;

      const key = e.key.toLowerCase();
      if (key === 'v') {
        e.preventDefault();
        navigate('/capture?mode=voice');
      } else if (key === 'n') {
        e.preventDefault();
        navigate('/capture?mode=write');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  useEffect(() => {
    if (addingReminder) {
      quickInputRef.current?.focus();
    }
  }, [addingReminder]);

  const firstName = user?.name?.trim().split(/\s+/)[0] || null;
  const greeting = firstName ? `${getTimeGreeting()}, ${firstName}` : getTimeGreeting();
  const todayStr = new Date().toISOString().split('T')[0];

  const todayLogs = useMemo(
    () => logs.filter((l) => l.logDate === todayStr),
    [logs, todayStr]
  );

  const displayedLogs = todayLogs.length > 0 ? todayLogs.slice(0, 4) : logs.slice(0, 3);

  const pendingReminders = useMemo(
    () => reminders.filter((r) => !r.is_completed),
    [reminders]
  );

  const handleCompleteReminder = (reminder: Reminder) => {
    const updated = reminders.map((r) =>
      r.id === reminder.id
        ? {
            ...r,
            is_completed: true,
            completed_at: new Date().toISOString(),
          }
        : r
    );
    persistReminders(updated);
    rollCompletedTaskIntoJournal(reminder.title);

    if (isAuthenticated && UUID_REGEX.test(reminder.id)) {
      fetch(`${API_BASE_URL}/api/reminders/${reminder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isCompleted: true }),
      }).catch(() => {});
    }
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newReminderTitle.trim();
    if (!title) return;

    const key = reminderDedupeKey({ title, due_date: todayStr, is_completed: false });
    if (reminders.some((r) => !r.is_completed && reminderDedupeKey(r) === key)) {
      setNewReminderTitle('');
      setAddingReminder(false);
      return;
    }

    const tempId = `rem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowIso = new Date().toISOString();
    const newItem: Reminder = {
      id: tempId,
      user_id: isAuthenticated && user?.id ? user.id : 'guest',
      title,
      notes: null,
      due_date: todayStr,
      due_time: null,
      is_important: false,
      is_completed: false,
      completed_at: null,
      source: 'manual',
      created_at: nowIso,
      updated_at: nowIso,
    };

    persistReminders([newItem, ...reminders]);
    setNewReminderTitle('');
    setAddingReminder(false);

    if (isAuthenticated) {
      fetch(`${API_BASE_URL}/api/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title,
          dueDate: todayStr,
          source: 'manual',
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const dto = (await res.json()) as ReminderDTO;
          const current = loadLocalReminders();
          const reconciled = current.map((item) =>
            item.id === tempId
              ? { ...item, id: dto.id, user_id: dto.userId }
              : item
          );
          persistReminders(reconciled);
        })
        .catch(() => {});
    }
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-8 py-8 lg:py-12 space-y-8">
      {/* Open Canvas Header */}
      <header className="flex items-center justify-between gap-8">
        <div className="space-y-3 min-w-0">
          <p className="text-[13px] font-medium text-ink-muted">{greeting}</p>

          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] leading-[1.18] text-ink">
            Capture your work, make it count.
          </h1>

          <p className="text-[15px] leading-relaxed max-w-[60ch]">
            <strong className="font-semibold text-ink">Your work. Documented.</strong>{' '}
            <span className="text-ink-secondary">
              Record or write today&apos;s progress so nothing you build disappears.
            </span>
          </p>
        </div>

        {/* Flat matte journal-page mark (no outer box, no gradients) */}
        <svg
          width="140"
          height="116"
          viewBox="0 0 140 116"
          fill="none"
          aria-hidden="true"
          className="hidden md:block shrink-0"
        >
          <path
            d="M24 62C18 35 41 13 72 15C101 17 125 36 121 63C117 89 92 103 65 101C40 99 29 85 24 62Z"
            className="fill-accent-bg"
          />
          <g transform="rotate(-7 70 58)">
            <rect
              x="40"
              y="18"
              width="60"
              height="76"
              rx="10"
              className="fill-surface stroke-line-focus"
              strokeWidth="1.5"
            />
            <rect
              x="51"
              y="32"
              width="24"
              height="5"
              rx="2.5"
              className="fill-accent"
            />
            <rect
              x="51"
              y="45"
              width="38"
              height="4"
              rx="2"
              className="fill-line"
            />
            <rect
              x="51"
              y="55"
              width="32"
              height="4"
              rx="2"
              className="fill-line"
            />
            <rect
              x="51"
              y="65"
              width="26"
              height="4"
              rx="2"
              className="fill-line"
            />
            <rect
              x="51"
              y="75"
              width="18"
              height="4"
              rx="2"
              className="fill-line"
            />
          </g>
          <circle cx="98" cy="80" r="15" className="fill-accent" />
          <path
            d="M91.5 80.5L96 85L104.5 76"
            className="stroke-cta-fg"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </header>

      {/* Unified 50/50 Split Capture Bar */}
      <section aria-label="Capture work">
        <div className="bg-surface border border-line-focus rounded-[12px] overflow-hidden grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-line shadow-sm">
          <button
            type="button"
            onClick={() => navigate('/capture?mode=voice')}
            className="group flex items-center justify-between gap-4 px-5 py-4.5 text-left hover:bg-surface-2/40 transition-colors duration-150 cursor-pointer"
          >
            <span className="flex items-center gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-[10px] bg-accent-bg border border-accent-border text-accent flex items-center justify-center shrink-0">
                <Mic className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold text-ink leading-snug">
                  Record with Voice
                </span>
                <span className="block text-[12.5px] text-ink-muted leading-snug mt-0.5">
                  Up to 2 min · Auto-transcribed
                </span>
              </span>
            </span>
            <kbd className="sekh-kbd hidden sm:inline-flex shrink-0">V</kbd>
          </button>

          <button
            type="button"
            onClick={() => navigate('/capture?mode=write')}
            className="group flex items-center justify-between gap-4 px-5 py-4.5 text-left hover:bg-surface-2/40 transition-colors duration-150 cursor-pointer"
          >
            <span className="flex items-center gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-[10px] bg-accent-bg border border-accent-border text-accent flex items-center justify-center shrink-0">
                <SquarePen className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold text-ink leading-snug">
                  Write Note
                </span>
                <span className="block text-[12.5px] text-ink-muted leading-snug mt-0.5">
                  Jot down notes or daily wins
                </span>
              </span>
            </span>
            <kbd className="sekh-kbd hidden sm:inline-flex shrink-0">N</kbd>
          </button>
        </div>
      </section>

      {/* Open 2-Column Activity Grid (60% / 40%, strictly top-aligned) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-7 border-t border-line items-start">
        {/* Left: Today's Work Log (60%) */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-line-subtle">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[13.5px] font-semibold text-ink">
                {todayLogs.length > 0 ? "Today's work log" : 'Recent work log'}
              </h2>
              <span className="sekh-tabular text-[12px] text-ink-muted">
                {todayLogs.length > 0 ? todayLogs.length : displayedLogs.length}
              </span>
            </div>
            <Link
              to="/journal"
              className="text-[12.5px] font-medium text-accent hover:underline"
            >
              Open journal →
            </Link>
          </div>

          {displayedLogs.length === 0 ? (
            <div className="py-8 text-[14px] text-ink-muted leading-relaxed">
              Nothing logged yet today. Record a quick voice note or jot down what you worked on to start your record.
            </div>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {displayedLogs.map((entry) => {
                const title =
                  entry.accomplishments[0] ||
                  entry.rawText.split('\n')[0] ||
                  'Work log entry';
                const summary =
                  entry.rawText && entry.rawText.trim() !== title.trim()
                    ? entry.rawText.trim()
                    : entry.accomplishments.slice(1).join(' · ');
                const timeText = formatShortTime(entry.createdAt);

                return (
                  <li key={entry.id}>
                    <Link
                      to={`/journal?entry=${encodeURIComponent(entry.id)}`}
                      className="group flex items-start gap-4 py-3.5 hover:bg-surface-2/30 -mx-2 px-2 rounded-[8px] transition-colors duration-150"
                    >
                      <span className="sekh-tabular w-16 shrink-0 text-[11.5px] text-ink-muted pt-0.5">
                        {entry.logDate === todayStr ? timeText || 'Today' : entry.logDate.slice(5)}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[14px] font-semibold text-ink group-hover:text-accent transition-colors leading-snug line-clamp-1">
                          {title}
                        </p>
                        {summary && (
                          <p className="text-[13px] text-ink-secondary leading-relaxed line-clamp-2">
                            {summary}
                          </p>
                        )}
                        <p className="text-[11.5px] text-ink-muted">
                          {entry.source === 'voice' ? 'Voice' : 'Text'}
                          {entry.isCompiled === false ? ' · Saved note' : ' · Compiled standup'}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Compact Bottom Strip */}
          <div className="mt-2 pt-3.5 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span className="text-ink-muted">
              {todayLogs.length > 0 ? (
                <>
                  <span className="sekh-tabular text-ink font-medium">{todayLogs.length}</span>{' '}
                  {todayLogs.length === 1 ? 'entry' : 'entries'} logged today · ready for standup
                </>
              ) : (
                'Ready to capture your first update today'
              )}
            </span>
            <Link
              to="/capture?mode=write"
              className="font-medium text-accent hover:underline"
            >
              Compile update →
            </Link>
          </div>
        </div>

        {/* Right: Pending Reminders (40%) */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-line-subtle">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[13.5px] font-semibold text-ink">Pending reminders</h2>
              <span className="sekh-tabular text-[12px] text-ink-muted">
                {pendingReminders.length}
              </span>
            </div>
            <Link
              to="/reminders"
              className="text-[12.5px] font-medium text-accent hover:underline"
            >
              Manage →
            </Link>
          </div>

          {pendingReminders.length === 0 ? (
            <p className="py-5 text-[13.5px] text-ink-muted leading-relaxed">
              No pending follow-ups. Next steps extracted from captures appear here automatically.
            </p>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {pendingReminders.slice(0, 5).map((item) => {
                const due = formatDueLabel(item.due_date, todayStr);
                const sourceLabel =
                  item.source === 'work_capture' ? 'From capture' : 'Manual';

                return (
                  <li key={item.id} className="flex items-start gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleCompleteReminder(item)}
                      aria-label={`Mark "${item.title}" as complete`}
                      className="mt-0.5 w-[18px] h-[18px] rounded-full border-[1.5px] border-check-ring hover:border-accent hover:bg-accent-bg shrink-0 transition-colors duration-150 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium text-ink leading-snug line-clamp-2">
                        {item.title}
                      </p>
                      <p className="text-[11.5px] text-ink-muted mt-1 flex flex-wrap items-center gap-x-1.5">
                        {due.text && (
                          <span
                            className={`sekh-tabular ${
                              due.isTodayOrPast ? 'text-accent font-medium' : 'text-ink-muted'
                            }`}
                          >
                            {due.text}
                          </span>
                        )}
                        {due.text && <span aria-hidden="true">·</span>}
                        <span>{sourceLabel}</span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Dashed Quick-Add Row */}
          <div className="mt-2.5">
            {addingReminder ? (
              <form
                onSubmit={handleQuickAddSubmit}
                className="flex items-center gap-2 px-3 py-2 rounded-[8px] border border-accent bg-surface"
              >
                <label htmlFor="home-quick-reminder" className="sr-only">
                  Add a reminder or next step
                </label>
                <input
                  ref={quickInputRef}
                  id="home-quick-reminder"
                  type="text"
                  value={newReminderTitle}
                  onChange={(e) => setNewReminderTitle(e.target.value)}
                  onBlur={() => {
                    if (!newReminderTitle.trim()) setAddingReminder(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setNewReminderTitle('');
                      setAddingReminder(false);
                    }
                  }}
                  placeholder="Add a reminder or next step…"
                  className="flex-1 min-w-0 bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted outline-none"
                />
                <button
                  type="submit"
                  disabled={!newReminderTitle.trim()}
                  className="px-2.5 py-1 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12px] font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  Add
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingReminder(true)}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-[8px] border border-dashed border-line hover:border-line-focus text-[13px] text-ink-muted hover:text-ink transition-colors duration-150 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Add a reminder or next step…</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Public Footer (Visible Privacy & Terms links for users & OAuth verification) */}
      <footer className="pt-6 border-t border-line-subtle flex flex-wrap items-center justify-between gap-3 text-[12px] text-ink-muted">
        <span>SEKH · Your work. Documented.</span>
        <nav aria-label="Legal" className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-ink underline transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-ink underline transition-colors">
            Terms of Service
          </Link>
        </nav>
      </footer>
    </div>
  );
}
