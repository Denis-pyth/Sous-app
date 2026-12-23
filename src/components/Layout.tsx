import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  BookOpen,
  FileBarChart2,
  ListTodo,
  Settings,
  Mic,
  Search,
  Moon,
  Sun,
  LogIn,
} from 'lucide-react';
import { SekhLogo } from './SekhLogo';
import { QuickVoiceSheet } from './QuickVoiceSheet';
import { GuestSignInNudge } from './GuestSignInNudge';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, matchExact: true },
  { to: '/journal', label: 'Journal', icon: BookOpen, matchExact: false },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, matchExact: false },
  { to: '/reminders', label: 'Reminders', icon: ListTodo, matchExact: false },
  { to: '/settings', label: 'Settings', icon: Settings, matchExact: false },
];

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [showQuickVoice, setShowQuickVoice] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Global Cmd/Ctrl+K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/journal?q=${encodeURIComponent(q)}` : '/journal');
  };

  const userInitial = (user?.name || user?.email || 'G').charAt(0).toUpperCase();

  return (
    <div className="min-h-dvh bg-background text-foreground flex">
      {/* Desktop Compact Left Sidebar (md and above) */}
      <aside className="hidden md:flex md:flex-col md:w-[228px] md:shrink-0 bg-surface border-r border-border sticky top-0 h-dvh">
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center">
          <NavLink
            to="/"
            className="inline-flex items-center rounded-md focus-visible:outline-offset-4"
            aria-label="SEKH Home"
          >
            <SekhLogo size="md" />
          </NavLink>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Primary" className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon, matchExact }) => {
            const isActive = matchExact
              ? location.pathname === '/' || location.pathname === '/capture'
              : location.pathname.startsWith(to);

            return (
              <NavLink
                key={to}
                to={to}
                end={matchExact}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] transition-colors duration-150 ${
                  isActive
                    ? 'bg-primary-subtle text-primary font-semibold'
                    : 'text-foreground-muted hover:text-foreground hover:bg-surface-elevated font-medium'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer: Appearance Toggle + User / Account */}
        <div className="p-3 border-t border-border space-y-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors duration-150 cursor-pointer"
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
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-elevated transition-colors duration-150"
            >
              <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground text-[12px] font-semibold flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[13px] font-medium text-foreground truncate">
                  {user.name || 'Signed in'}
                </span>
                {user.email && (
                  <span className="block text-[11px] text-foreground-muted truncate">
                    {user.email}
                  </span>
                )}
              </span>
            </NavLink>
          ) : (
            <NavLink
              to="/auth"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-foreground hover:bg-surface-elevated transition-colors duration-150"
            >
              <LogIn className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>Sign in</span>
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Utility Bar */}
        <header className="hidden md:flex items-center justify-between gap-4 h-16 px-8 bg-background/90 border-b border-border/70 sticky top-0 z-30">
          <search className="w-full max-w-sm">
            <form onSubmit={handleQuickSearchSubmit} className="relative w-full">
              <Search
                className="w-4 h-4 text-foreground-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search work journal…"
                aria-label="Search work journal"
                className="w-full h-9 pl-9 pr-12 rounded-lg bg-surface border border-border text-[13px] text-foreground placeholder:text-foreground-muted focus:border-border-focus transition-colors"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-foreground-muted font-sans">
                ⌘K
              </kbd>
            </form>
          </search>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowQuickVoice(true)}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-primary-subtle hover:bg-primary-border/60 text-primary border border-primary-border text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Voice note</span>
            </button>

            {user ? (
              <NavLink
                to="/settings"
                aria-label="Account settings"
                className="w-9 h-9 rounded-full bg-primary text-primary-foreground text-[13px] font-semibold flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                {userInitial}
              </NavLink>
            ) : (
              <NavLink
                to="/auth"
                className="inline-flex items-center h-9 px-3.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors duration-150"
              >
                Sign in
              </NavLink>
            )}
          </div>
        </header>

        {/* Mobile Top Bar (< md) */}
        <header className="md:hidden flex items-center justify-between h-16 px-4 bg-background/95 border-b border-border sticky top-0 z-30">
          <NavLink to="/" aria-label="SEKH Home">
            <SekhLogo size="sm" />
          </NavLink>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQuickVoice(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer"
              aria-label="Record voice note"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>Record</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-11 h-11 rounded-lg border border-border bg-surface flex items-center justify-center text-foreground-muted hover:text-foreground transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 w-full pb-24 md:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-40"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, matchExact }) => {
            const isActive = matchExact
              ? location.pathname === '/' || location.pathname === '/capture'
              : location.pathname.startsWith(to);

            return (
              <NavLink
                key={to}
                to={to}
                end={matchExact}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-lg transition-colors ${
                  isActive
                    ? 'text-primary font-semibold'
                    : 'text-foreground-muted hover:text-foreground font-medium'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
                <span className="text-[11px] leading-none">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Global Quick Voice Capture Sheet */}
      <QuickVoiceSheet
        isOpen={showQuickVoice}
        onClose={() => setShowQuickVoice(false)}
      />

      {/* Guest 30-min Nudge & 3-hour Sign-In Gate */}
      <GuestSignInNudge />
    </div>
  );
}
