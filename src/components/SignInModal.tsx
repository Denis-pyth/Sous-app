import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowRight } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export function SignInModal({
  isOpen,
  onClose,
  title = 'Sign in to SEKH',
  description = 'Sync your work journal, reminders, and workspace integrations across devices.',
}: SignInModalProps) {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const handleOAuthSignIn = (provider: 'google' | 'github') => {
    window.location.href = `${API_BASE_URL}/api/auth/signin/${provider}`;
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth-meta/email-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      setNotice(data.message || data.error || 'Try Google sign-in or continue in Guest mode.');
    } catch {
      setNotice('Server unreachable right now — your notes stay saved locally in Guest mode.');
    }
  };

  return (
    <ModalDialog isOpen={isOpen} onClose={onClose} title={title} description={description}>
      <div className="space-y-4">
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => handleOAuthSignIn('google')}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors cursor-pointer"
          >
            <span>Continue with Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleOAuthSignIn('github')}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg bg-surface hover:bg-surface-elevated border border-border text-[14px] font-medium text-foreground transition-colors cursor-pointer"
          >
            <span>Continue with GitHub</span>
          </button>
        </div>

        <div className="relative flex items-center py-0.5">
          <div className="flex-1 border-t border-border" />
          <span className="px-2.5 text-[12px] text-foreground-muted">or email link</span>
          <div className="flex-1 border-t border-border" />
        </div>

        <form onSubmit={handleEmailSubmit} className="flex gap-2">
          <label htmlFor="modal-auth-email" className="sr-only">
            Email address
          </label>
          <input
            id="modal-auth-email"
            type="email"
            required
            autoComplete="username"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-background border border-border text-[14px] text-foreground placeholder:text-foreground-muted/70 focus:border-border-focus"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer shrink-0"
          >
            <Mail className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>

        {notice && (
          <p role="status" className="text-[13px] text-foreground-muted leading-relaxed">
            {notice}
          </p>
        )}

        <div className="pt-3 border-t border-border flex items-center justify-between text-[13px]">
          <button
            type="button"
            onClick={onClose}
            className="text-foreground-muted hover:text-foreground cursor-pointer"
          >
            Continue as guest
          </button>
          <Link
            to="/auth"
            onClick={onClose}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <span>Full sign-in page</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </ModalDialog>
  );
}
