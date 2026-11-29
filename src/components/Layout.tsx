import { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { ListTodo, PenLine, Settings, LogIn, BookOpen } from 'lucide-react';
import { SignInModal } from './SignInModal';
import { useAuth } from '../hooks/useAuth';

const tabs = [
  {
    to: '/',
    icon: PenLine,
    label: 'Capture',
  },
  {
    to: '/journal',
    icon: BookOpen,
    label: 'Journal',
  },
  {
    to: '/reminders',
    icon: ListTodo,
    label: 'Reminders',
  },
  {
    to: '/settings',
    icon: Settings,
    label: 'Settings',
  },
];

export function Layout() {
  const location = useLocation();
  const { user } = useAuth();
  const [showSignInModal, setShowSignInModal] = useState(false);

  return (
    <div className="min-h-screen bg-background flex flex-col text-foreground">
      {/* Desktop Header Navigation (md and above) */}
      <header className="hidden md:flex items-center justify-between h-16 px-6 border-b border-border bg-surface/80 backdrop-blur-md sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-base font-mono">
            L
          </div>
          <span className="font-bold text-lg tracking-tight">Logit</span>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-elevated text-foreground-muted border border-border">
            Work Evidence & Daily Log
          </span>
        </div>

        <nav className="flex items-center gap-2">
          {tabs.map(({ to, icon: Icon, label }) => {
            const isActive =
              to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(to);

            return (
              <NavLink
                key={to}
                to={to}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-surface-elevated text-primary'
                    : 'text-foreground-muted hover:text-foreground hover:bg-surface-elevated/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </NavLink>
            );
          })}

          {!user && (
            <button
              onClick={() => setShowSignInModal(true)}
              className="ml-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/20 text-xs font-semibold text-primary transition-all cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-4xl mx-auto pb-24 md:pb-12">
        <Outlet />
      </main>

      {/* Mobile Bottom Tab Bar (hidden on md screens) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface/95 backdrop-blur-md border-t border-border z-50">
        <div className="flex items-center justify-around h-16 px-2">
          {tabs.map(({ to, icon: Icon, label }) => {
            const isActive =
              to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(to);

            return (
              <NavLink
                key={to}
                to={to}
                className={`flex flex-col items-center justify-center gap-1 min-w-[64px] py-1 px-2 rounded-lg transition-colors ${
                  isActive
                    ? 'text-primary'
                    : 'text-foreground-muted hover:text-foreground'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Sign In Modal */}
      <SignInModal
        isOpen={showSignInModal}
        onClose={() => setShowSignInModal(false)}
      />
    </div>
  );
}
