import { useState, useEffect } from 'react';
import { LogOut, User, Mail, Calendar, FileText, Briefcase } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import type { Profile } from '../lib/supabase';

export function Settings() {
  const { user, isAnonymous, signInWithGoogle, signInWithEmail, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        if (data) setProfile(data);
      });
  }, [user]);

  const handleConnectGoogleCalendar = async () => {
    setMessage(null);
    await signInWithGoogle(true);
  };

  const handleLinkEmail = async () => {
    if (!emailInput.trim()) return;
    setSaving(true);
    setMessage(null);
    await signInWithEmail(emailInput);
    setMessage('Check your email to complete the link.');
    setShowEmailInput(false);
    setEmailInput('');
    setSaving(false);
  };

  return (
    <div className="flex flex-col min-h-full">
      <header className="px-5 pt-12 pb-4">
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
      </header>

      <div className="px-5 flex-1 space-y-4">
        {/* Account section */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <span className="text-[13px] font-medium text-foreground-muted">
              Account
            </span>
          </div>

          {/* Status */}
          <div className="flex items-center gap-3 px-4 py-3">
            <User className="w-5 h-5 text-foreground-muted" />
            <div className="flex-1 min-w-0">
              <p className="text-[15px] text-foreground">
                {isAnonymous ? 'Guest User' : user?.email || 'Signed In'}
              </p>
              <p className="text-[13px] text-foreground-muted">
                {isAnonymous
                  ? 'Your reminders are tied to this device. Link an account to keep them safe.'
                  : 'Account linked'}
              </p>
            </div>
          </div>

          {/* Link Email */}
          {isAnonymous && (
            <div className="px-4 py-3 border-t border-border">
              {showEmailInput ? (
                <div className="flex gap-2">
                  <div className="flex items-center gap-2 flex-1 bg-background border border-border rounded-lg px-3 py-2">
                    <Mail className="w-4 h-4 text-foreground-muted shrink-0" />
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="your@email.com"
                      className="flex-1 bg-transparent text-[14px] text-foreground placeholder:text-foreground-muted outline-none"
                      onKeyDown={(e) => e.key === 'Enter' && handleLinkEmail()}
                    />
                  </div>
                  <button
                    onClick={handleLinkEmail}
                    disabled={!emailInput.trim() || saving}
                    className="px-4 py-2 rounded-lg bg-primary text-white text-[14px] font-medium transition-all duration-150 active:scale-[0.97] disabled:opacity-40 cursor-pointer"
                  >
                    Link
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowEmailInput(true)}
                  className="flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-surface-elevated transition-colors duration-150 cursor-pointer"
                >
                  <Mail className="w-5 h-5 text-foreground-muted" />
                  <span className="text-[15px] text-foreground">
                    Link email address
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Integrations */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <span className="text-[13px] font-medium text-foreground-muted">
              Integrations
            </span>
          </div>

          {/* Google Calendar */}
          <button
            onClick={handleConnectGoogleCalendar}
            className="flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-surface-elevated transition-colors duration-150 cursor-pointer border-b border-border"
          >
            <Calendar className="w-5 h-5 text-foreground-muted" />
            <span className="text-[15px] text-foreground">
              {profile?.google_token_encrypted
                ? 'Google Calendar — Connected'
                : 'Connect Google Calendar'}
            </span>
          </button>

          {/* Notion */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
            <FileText className="w-5 h-5 text-foreground-muted" />
            <div className="flex-1 min-w-0">
              <p className="text-[15px] text-foreground">Notion</p>
              <p className="text-[13px] text-foreground-muted">
                Push status updates to your Notion workspace from Work Capture.
              </p>
            </div>
          </div>

          {/* Jira */}
          <div className="flex items-center gap-3 px-4 py-3">
            <Briefcase className="w-5 h-5 text-foreground-muted" />
            <div className="flex-1 min-w-0">
              <p className="text-[15px] text-foreground">Jira</p>
              <p className="text-[13px] text-foreground-muted">
                Create Jira issues from status updates in Work Capture.
              </p>
            </div>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div className="p-3 rounded-lg bg-primary/10 text-primary text-sm text-center">
            {message}
          </div>
        )}

        {/* Sign Out */}
        <button
          onClick={signOut}
          className="flex items-center gap-3 w-full px-4 py-3 rounded-xl bg-surface border border-border hover:bg-destructive-muted hover:border-destructive/30 transition-colors duration-150 cursor-pointer group"
        >
          <LogOut className="w-5 h-5 text-foreground-muted group-hover:text-destructive transition-colors duration-150" />
          <span className="text-[15px] text-foreground group-hover:text-destructive transition-colors duration-150">
            Sign Out
          </span>
        </button>

        <p className="text-center text-[12px] text-foreground-muted pb-6">
          Sous — your quiet assistant
        </p>
      </div>
    </div>
  );
}
