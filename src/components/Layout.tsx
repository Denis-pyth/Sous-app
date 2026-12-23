import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  BookOpen,
  FileBarChart2,
  ListTodo,
  Settings,
  Mic,
  SquarePen,
  Search,
  Moon,
  Sun,
  ArrowRight,
  LogIn,
} from 'lucide-react';
import { SekhLogo } from './SekhLogo';
import { QuickVoiceSheet } from './QuickVoiceSheet';
import { GuestSignInNudge } from './GuestSignInNudge';
import { ModalDialog } from './ModalDialog';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import {
  DATA_SYNCED_EVENT,
  LOCAL_COUNTS_EVENT,
  JOURNAL_STORAGE_KEY,
  REMINDERS_STORAGE_KEY,
  dedupeReminders,
} from '../lib/guestSync';
import type { WorkLogDTO } from '../features/journal/types';
import type { Reminder } from '../types/reminder';

const DESKTOP_NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, matchExact: true },
  { to: '/journal', label: 'Journal', icon: BookOpen, matchExact: false, countKey: 'journal' as const },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, matchExact: false },
  { to: '/reminders', label: 'Reminders', icon: ListTodo, matchExact: false, countKey: 'reminders' as const },
  { to: '/settings', label: 'Settings', icon: Settings, matchExact: false },
];

const MOBILE_TAB_ITEMS = [
  { to: '/', label: 'Home', icon: Home, matchExact: true },
  { to: '/journal', label: 'Journal', icon: BookOpen, matchExact: false },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, matchExact: false },
  { to: '/reminders', label: 'Tasks', icon: ListTodo, matchExact: false },
];

function readJournalEntries(): WorkLogDTO[] {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readOpenReminders(): Reminder[] {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? dedupeReminders(parsed).filter((r) => !r.is_completed) : [];
  } catch {
    return [];
  }
}

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [showQuickVoice, setShowQuickVoice] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [journalEntries, setJournalEntries] = useState<WorkLogDTO[]>(() => readJournalEntries());
  const [openReminders, setOpenReminders] = useState<Reminder[]>(() => readOpenReminders());
  const searchInputRef = useRef<HTMLInputElement>(null);

  const refreshCounts = useCallback(() => {
    setJournalEntries(readJournalEntries());
    setOpenReminders(readOpenReminders());
  }, []);

  useEffect(() => {
    refreshCounts();
  }, [location.pathname, location.search, isAuthenticated, refreshCounts]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === JOURNAL_STORAGE_KEY || e.key === REMINDERS_STORAGE_KEY) {
        refreshCounts();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(DATA_SYNCED_EVENT, refreshCounts);
    window.addEventListener(LOCAL_COUNTS_EVENT, refreshCounts);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(DATA_SYNCED_EVENT, refreshCounts);
      window.removeEventListener(LOCAL_COUNTS_EVENT, refreshCounts);
    };
  }, [refreshCounts]);

  // Global Cmd/Ctrl+K command search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        refreshCounts();
        setShowSearch(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [refreshCounts]);

  useEffect(() => {
    if (showSearch) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
    setSearchQuery('');
  }, [showSearch]);

  const matchedLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return journalEntries.slice(0, 4);
    return journalEntries
      .filter(
        (l) =>
          l.statusUpdate.toLowerCase().includes(q) ||
          l.rawText.toLowerCase().includes(q) ||
          l.accomplishments.some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [journalEntries, searchQuery]);

  const matchedReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return openReminders.slice(0, 3);
    return openReminders.filter((r) => r.title.toLowerCase().includes(q)).slice(0, 4);
  }, [openReminders, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setShowSearch(false);
    navigate(q ? `/journal?q=${encodeURIComponent(q)}` : '/journal');
  };

  const openSearchDialog = () => {
    refreshCounts();
    setShowSearch(true);
  };

  const userInitial = (user?.name || user?.email || 'G').charAt(0).toUpperCase();
  const journalCount = journalEntries.length;
  const openReminderCount = openReminders.length;

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Fixed 236px Left Sidebar (>= 1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[236px] lg:shrink-0 bg-sidebar border-r border-line sticky top-0 h-dvh">
        {/* Brand Row */}
        <div className="h-14 px-4 flex items-center shrink-0">
          <NavLink
            to="/"
            className="inline-flex items-center rounded-[6px] focus-visible:outline-offset-4"
            aria-label="SEKH Home"
          >
            <SekhLogo size="md" />
          </NavLink>
        </div>

        {/* Integrated Global Search Trigger (Cmd/Ctrl+K) */}
        <div className="px-3 pb-3 shrink-0">
          <button
            type="button"
            onClick={openSearchDialog}
            aria-label="Search work journal and reminders"
            className="w-full h-9 px-2.5 rounded-[8px] bg-surface border border-line hover:border-line-focus text-ink-muted hover:text-ink text-[13px] flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search…</span>
            </span>
            <kbd className="sekh-kbd shrink-0">⌘K</kbd>
          </button>
        </div>

        {/* 5 Primary Navigation Links */}
        <nav aria-label="Primary" className="flex-1 px-2.5 py-1 space-y-0.5 overflow-y-auto">
          {DESKTOP_NAV_ITEMS.map(({ to, label, icon: Icon, matchExact, countKey }) => {
            const isActive = matchExact
              ? location.pathname === '/' || location.pathname === '/capture'
              : location.pathname.startsWith(to);

            const count =
              countKey === 'journal'
                ? journalCount
                : countKey === 'reminders'
                ? openReminderCount
                : null;

            return (
              <NavLink
                key={to}
                to={to}
                end={matchExact}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[8px] text-[13.5px] transition-colors duration-150 ${
                  isActive
                    ? 'bg-accent-bg text-accent font-semibold'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-2/70 font-medium'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {count !== null && count > 0 && (
                  <span
                    className={`sekh-tabular text-[11.5px] shrink-0 ${
                      isActive ? 'text-accent' : 'text-ink-muted'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer: Appearance Toggle + User Card */}
        <div className="p-3 border-t border-line space-y-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-[13px] font-medium text-ink-secondary hover:text-ink hover:bg-surface-2/70 transition-colors duration-150 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Light mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dark mode</span>
              </>
            )}
          </button>

          {user ? (
            <NavLink
              to="/settings"
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] border border-transparent hover:border-line hover:bg-surface transition-colors duration-150"
            >
              <span className="w-7 h-7 rounded-full bg-accent-bg border border-accent-border text-accent text-[12px] font-semibold flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[13px] font-semibold text-ink truncate leading-tight">
                  {user.name || 'Signed in'}
                </span>
                <span className="block text-[11.5px] text-ink-muted truncate leading-tight mt-0.5">
                  {user.email || 'Cloud synced'}
                </span>
              </span>
            </NavLink>
          ) : (
            <NavLink
              to="/auth"
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] border border-line bg-surface hover:border-line-focus transition-colors duration-150"
            >
              <span className="w-7 h-7 rounded-full bg-surface-2 border border-line text-ink-secondary text-[12px] font-semibold flex items-center justify-center shrink-0">
                G
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[13px] font-semibold text-ink truncate leading-tight">
                  Guest mode
                </span>
                <span className="block text-[11.5px] text-accent font-medium leading-tight mt-0.5">
                  Sign in →
                </span>
              </span>
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile & Tablet Compact Top Bar (< 1024px) */}
        <header className="lg:hidden flex items-center justify-between h-14 px-4 bg-canvas/95 backdrop-blur-sm border-b border-line sticky top-0 z-30">
          <NavLink to="/" aria-label="SEKH Home" className="inline-flex items-center">
            <SekhLogo size="md" />
          </NavLink>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQuickVoice(true)}
              aria-label="Open quick voice capture"
              className="w-9 h-9 rounded-[8px] bg-accent-bg border border-accent-border text-accent flex items-center justify-center transition-colors duration-150 cursor-pointer"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={openSearchDialog}
              aria-label="Search"
              className="w-9 h-9 rounded-[8px] bg-surface border border-line text-ink-secondary flex items-center justify-center transition-colors duration-150 cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>

            <NavLink
              to="/settings"
              aria-label="Settings"
              className="w-9 h-9 rounded-[8px] bg-surface border border-line text-ink-secondary flex items-center justify-center transition-colors duration-150"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </NavLink>

            {user ? (
              <NavLink
                to="/settings"
                aria-label="Account"
                className="w-8 h-8 rounded-full bg-accent-bg border border-accent-border text-accent text-[12px] font-semibold flex items-center justify-center"
              >
                {userInitial}
              </NavLink>
            ) : (
              <NavLink
                to="/auth"
                aria-label="Sign in"
                className="inline-flex items-center gap-1 h-9 px-2.5 rounded-[8px] border border-line bg-surface text-[12.5px] font-medium text-ink"
              >
                <LogIn className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Sign in</span>
              </NavLink>
            )}
          </div>
        </header>

        {/* Active View Content (no redundant desktop top bar) */}
        <main className="flex-1 w-full pb-24 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile & Tablet Fixed 64px Bottom Tab Bar (Home, Journal, Reports, Tasks) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-sidebar/95 backdrop-blur-sm border-t border-line z-40"
      >
        <div className="grid grid-cols-4 h-full px-2">
          {MOBILE_TAB_ITEMS.map(({ to, label, icon: Icon, matchExact }) => {
            const isActive = matchExact
              ? location.pathname === '/' || location.pathname === '/capture'
              : location.pathname.startsWith(to);

            return (
              <NavLink
                key={to}
                to={to}
                end={matchExact}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 rounded-[8px] transition-colors duration-150 ${
                  isActive
                    ? 'text-accent font-semibold'
                    : 'text-ink-muted hover:text-ink font-medium'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
                <span className="text-[11px] leading-none">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Command Search Dialog (Cmd/Ctrl+K) */}
      <ModalDialog
        isOpen={showSearch}
        onClose={() => setShowSearch(false)}
        title="Search SEKH"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search journal entries, tasks, or press Enter…"
              aria-label="Search journal entries and tasks"
              className="w-full h-10 pl-9 pr-3 rounded-[8px] bg-canvas border border-line focus:border-accent text-[14px] text-ink placeholder:text-ink-muted"
            />
          </form>

          {/* Quick Capture Actions */}
          {!searchQuery.trim() && (
            <div className="space-y-1">
              <p className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted px-1 pb-1">
                Quick actions
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowSearch(false);
                  navigate('/capture?mode=voice');
                }}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[8px] hover:bg-surface-2 text-[13.5px] text-ink transition-colors duration-150 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Mic className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Record with Voice</span>
                </span>
                <kbd className="sekh-kbd">V</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSearch(false);
                  navigate('/capture?mode=write');
                }}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[8px] hover:bg-surface-2 text-[13.5px] text-ink transition-colors duration-150 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <SquarePen className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                  <span>Write Note</span>
                </span>
                <kbd className="sekh-kbd">N</kbd>
              </button>
            </div>
          )}

          {/* Journal Results */}
          {matchedLogs.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted px-1 pb-1">
                Journal
              </p>
              <div className="divide-y divide-line-subtle">
                {matchedLogs.map((entry) => {
                  const title =
                    entry.accomplishments[0] ||
                    entry.rawText.split('\n')[0] ||
                    'Work log entry';
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setShowSearch(false);
                        navigate(`/journal?entry=${encodeURIComponent(entry.id)}`);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-2 py-2.5 hover:bg-surface-2/60 rounded-[6px] text-left transition-colors duration-150 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-ink truncate">{title}</p>
                        <p className="sekh-tabular text-[11.5px] text-ink-muted mt-0.5">
                          {entry.logDate} · {entry.source === 'voice' ? 'Voice' : 'Text'}
                        </p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reminder Results */}
          {matchedReminders.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted px-1 pb-1">
                Reminders
              </p>
              <div className="divide-y divide-line-subtle">
                {matchedReminders.map((rem) => (
                  <button
                    key={rem.id}
                    type="button"
                    onClick={() => {
                      setShowSearch(false);
                      navigate('/reminders');
                    }}
                    className="w-full flex items-center justify-between gap-3 px-2 py-2.5 hover:bg-surface-2/60 rounded-[6px] text-left transition-colors duration-150 cursor-pointer"
                  >
                    <p className="text-[13.5px] font-medium text-ink truncate">{rem.title}</p>
                    {rem.due_date && (
                      <span className="sekh-tabular text-[11.5px] text-ink-muted shrink-0">
                        {rem.due_date}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchQuery.trim() && matchedLogs.length === 0 && matchedReminders.length === 0 && (
            <p className="text-[13.5px] text-ink-muted py-4 text-center">
              No local entries matched &ldquo;{searchQuery.trim()}&rdquo;. Press Enter to search your Journal.
            </p>
          )}
        </div>
      </ModalDialog>

      {/* Global Quick Voice Capture Sheet */}
      <QuickVoiceSheet
        isOpen={showQuickVoice}
        onClose={() => setShowQuickVoice(false)}
      />

      {/* Guest 30-min Active Nudge & 3-hour Active Gate */}
      <GuestSignInNudge />
    </div>
  );
}
