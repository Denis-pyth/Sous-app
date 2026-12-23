import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic,
  SquarePen,
  BookOpen,
  FileBarChart2,
  ListTodo,
  ArrowRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import {
  DATA_SYNCED_EVENT,
  REMINDERS_STORAGE_KEY,
  dedupeReminders,
} from '../lib/guestSync';
import type { Reminder } from '../types/reminder';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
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
  const { user } = useAuth();
  const { logs } = useWorkJournal();
  const [reminders, setReminders] = useState<Reminder[]>(() => loadLocalReminders());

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

  const firstName = user?.name?.trim().split(/\s+/)[0] || null;
  const greeting = firstName ? `${getTimeGreeting()}, ${firstName}` : getTimeGreeting();

  const todayStr = new Date().toISOString().split('T')[0];

  const todayLogs = useMemo(
    () => logs.filter((l) => l.logDate === todayStr),
    [logs, todayStr]
  );

  const recentLogs = useMemo(() => logs.slice(0, 3), [logs]);

  const pendingReminders = useMemo(
    () => reminders.filter((r) => !r.is_completed),
    [reminders]
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-8">
      {/* Primary Opening Stage: Greeting + Equal Voice & Write Capture Actions */}
      <section className="rounded-xl bg-surface border border-border p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-4 max-w-xl">
            <p className="text-[14px] font-medium text-foreground-muted">{greeting}</p>

            <div className="space-y-2.5">
              <h1 className="font-heading text-[30px] sm:text-[38px] font-bold tracking-[-0.03em] leading-[1.12] text-foreground">
                Capture your work, make it count.
              </h1>
              <p className="text-[15px] leading-relaxed text-foreground-muted max-w-[52ch]">
                Your work. Documented. Record or write today&apos;s progress so nothing you build disappears.
              </p>
            </div>

            {/* Dual Equal-Prominence Capture Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/capture?mode=voice')}
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors duration-150 cursor-pointer"
              >
                <Mic className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>Record with Voice</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/capture?mode=write')}
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-2.5 rounded-lg bg-surface hover:bg-surface-elevated text-foreground border border-border hover:border-border-hover text-[14px] font-semibold transition-colors duration-150 cursor-pointer"
              >
                <SquarePen className="w-[18px] h-[18px] text-primary" aria-hidden="true" />
                <span>Write Note</span>
              </button>
            </div>
          </div>

          {/* Calm Geometric Editorial Illustration (Desktop) */}
          <div className="hidden md:flex items-center justify-center shrink-0" aria-hidden="true">
            <svg width="176" height="148" viewBox="0 0 176 148" fill="none">
              <path
                d="M28 118C18 90 36 42 82 32C122 23 158 50 156 88C154 122 118 138 78 136C50 134 34 134 28 118Z"
                className="fill-primary-subtle"
              />
              <g transform="rotate(-7 88 74)">
                <rect
                  x="48"
                  y="24"
                  width="76"
                  height="96"
                  rx="10"
                  className="fill-surface stroke-border"
                  strokeWidth="1.5"
                />
                <rect x="62" y="42" width="34" height="5" rx="2.5" className="fill-primary/70" />
                <rect x="62" y="56" width="48" height="4" rx="2" className="fill-border" />
                <rect x="62" y="67" width="42" height="4" rx="2" className="fill-border" />
                <rect x="62" y="78" width="46" height="4" rx="2" className="fill-border" />
                <rect x="62" y="89" width="28" height="4" rx="2" className="fill-border" />
              </g>
              <circle cx="122" cy="96" r="16" className="fill-primary" />
              <path
                d="M115.5 96.5L120 101L129 91.5"
                className="stroke-primary-foreground"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* Quick Access Navigation Cards */}
      <section aria-label="Quick access">
        <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3 gap-3.5">
          <Link
            to="/journal"
            className="group rounded-xl bg-surface border border-border hover:border-border-hover p-4.5 flex items-start justify-between gap-3 transition-colors duration-150 shadow-sm"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
                <BookOpen className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-[15px] font-semibold text-foreground">Journal</h2>
                <p className="text-[13px] text-foreground-muted mt-0.5 tabular-nums">
                  {logs.length === 0
                    ? 'Your work history lives here'
                    : `${logs.length} ${logs.length === 1 ? 'entry' : 'entries'} preserved`}
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-foreground-muted group-hover:text-primary transition-colors shrink-0 mt-1"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/reports"
            className="group rounded-xl bg-surface border border-border hover:border-border-hover p-4.5 flex items-start justify-between gap-3 transition-colors duration-150 shadow-sm"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
                <FileBarChart2 className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-[15px] font-semibold text-foreground">Reports</h2>
                <p className="text-[13px] text-foreground-muted mt-0.5">
                  Reviews, dossiers &amp; summaries
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-foreground-muted group-hover:text-primary transition-colors shrink-0 mt-1"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/reminders"
            className="group rounded-xl bg-surface border border-border hover:border-border-hover p-4.5 flex items-start justify-between gap-3 transition-colors duration-150 shadow-sm"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
                <ListTodo className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-[15px] font-semibold text-foreground">
                  Reminders
                </h2>
                <p className="text-[13px] text-foreground-muted mt-0.5 tabular-nums">
                  {pendingReminders.length === 0
                    ? 'No pending next steps'
                    : `${pendingReminders.length} pending ${
                        pendingReminders.length === 1 ? 'task' : 'tasks'
                      }`}
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-foreground-muted group-hover:text-primary transition-colors shrink-0 mt-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      {/* Compact Daily Overview: Today's Activity + Pending Next Steps */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Recent / Today's Journal Activity */}
        <div className="rounded-xl bg-surface border border-border p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[16px] font-semibold text-foreground">
              {todayLogs.length > 0 ? "Today's saved activity" : 'Recent journal activity'}
            </h2>
            <Link
              to="/journal"
              className="text-[13px] font-medium text-primary hover:underline"
            >
              View all
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <div className="py-5 text-[14px] text-foreground-muted leading-relaxed">
              Nothing logged yet today. Record a quick voice note or jot down what you worked on to start your record.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {(todayLogs.length > 0 ? todayLogs.slice(0, 3) : recentLogs).map((entry) => {
                const headline =
                  entry.accomplishments[0] ||
                  entry.rawText.split('\n')[0] ||
                  'Work log entry';
                const timeText = new Date(entry.createdAt).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                });

                return (
                  <li key={entry.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      to={`/journal?entry=${encodeURIComponent(entry.id)}`}
                      className="block group"
                    >
                      <p className="text-[14px] font-medium text-foreground group-hover:text-primary transition-colors line-clamp-1">
                        {headline}
                      </p>
                      <p className="text-[13px] text-foreground-muted mt-0.5 flex items-center gap-2 tabular-nums">
                        <span>{entry.logDate === todayStr ? 'Today' : entry.logDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{timeText}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.source === 'voice' ? 'Voice' : 'Text'}</span>
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Pending Reminders */}
        <div className="rounded-xl bg-surface border border-border p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[16px] font-semibold text-foreground">
              Pending reminders
            </h2>
            <Link
              to="/reminders"
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Manage
            </Link>
          </div>

          {pendingReminders.length === 0 ? (
            <div className="py-5 text-[14px] text-foreground-muted leading-relaxed">
              You have no pending follow-ups. Next steps extracted from your captures appear here automatically.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {pendingReminders.slice(0, 4).map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                  <CheckCircle2
                    className="w-4 h-4 text-foreground-muted/60 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-foreground line-clamp-1">
                      {item.title}
                    </p>
                    {item.due_date && (
                      <p className="text-[13px] text-foreground-muted mt-0.5 flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>{item.due_date}</span>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
