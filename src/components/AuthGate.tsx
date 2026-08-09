import { ChefHat } from 'lucide-react';

interface AuthGateProps {
  onGetStarted: () => void;
}

export function AuthGate({ onGetStarted }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 text-center">
      <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
        <ChefHat className="w-10 h-10 text-primary" />
      </div>

      <h1 className="text-2xl font-bold text-foreground mb-2">Sous</h1>
      <p className="text-foreground-muted text-sm max-w-xs mb-10 leading-relaxed">
        The quiet assistant that keeps your day on track — reminders, meal ideas, and
        work capture, all in one place.
      </p>

      <button
        onClick={onGetStarted}
        className="w-full max-w-xs py-3.5 rounded-xl bg-primary text-white font-semibold text-[15px] transition-all duration-150 ease-out active:scale-[0.97] hover:bg-primary-hover cursor-pointer"
      >
        Get Started
      </button>

      <p className="text-foreground-muted text-xs mt-4 max-w-[240px] leading-relaxed">
        No sign-up needed — you can add an account later to keep your stuff safe.
      </p>
    </div>
  );
}
