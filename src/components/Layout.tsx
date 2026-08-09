import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { ListTodo, Sparkles, Settings, MapPin } from 'lucide-react';

const tabs = [
  {
    to: '/',
    icon: ListTodo,
    label: 'Reminders',
  },
  {
    to: '/capture',
    icon: Sparkles,
    label: 'Capture',
  },
  {
    to: '/nearby',
    icon: MapPin,
    label: 'Nearby',
  },
  {
    to: '/settings',
    icon: Settings,
    label: 'Settings',
  },
];

export function Layout() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background flex flex-col max-w-lg mx-auto">
      <main className="flex-1 overflow-y-auto pb-20">
        <Outlet />
      </main>

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-50">
        <div className="max-w-lg mx-auto flex items-center justify-around h-16 px-2">
          {tabs.map(({ to, icon: Icon, label }) => {
            const isActive =
              to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={({ isActive: active }) =>
                  `flex flex-col items-center justify-center gap-1 min-w-[64px] py-1 px-2 rounded-lg transition-colors duration-150 cursor-pointer ${
                    active || isActive
                      ? 'text-primary'
                      : 'text-foreground-muted hover:text-foreground'
                  }`
                }
              >
                <Icon className="w-6 h-6" />
                <span className="text-[11px] font-medium">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
