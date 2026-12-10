import { useState, useEffect } from 'react';
import {
  LogOut,
  User,
  LogIn,
  FileText,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useIntegrationConfig } from '../hooks/useIntegrationConfig';
import { SignInModal } from '../components/SignInModal';

export function Settings() {
  const { user, isAnonymous, signOut } = useAuth();
  const { config, saveConfig, serverStatus, isNotionReady, isJiraReady } = useIntegrationConfig();

  const [showSignInModal, setShowSignInModal] = useState(false);

  // Accordion states for integration configuration
  const [openNotion, setOpenNotion] = useState(false);
  const [openJira, setOpenJira] = useState(false);

  // Local form state for Notion
  const [notionApiKey, setNotionApiKey] = useState(config.notionApiKey);
  const [notionDatabaseId, setNotionDatabaseId] = useState(config.notionDatabaseId);
  const [notionSaved, setNotionSaved] = useState(false);

  // Local form state for Jira
  const [jiraDomain, setJiraDomain] = useState(config.jiraDomain);
  const [jiraEmail, setJiraEmail] = useState(config.jiraEmail);
  const [jiraApiToken, setJiraApiToken] = useState(config.jiraApiToken);
  const [jiraProjectKey, setJiraProjectKey] = useState(config.jiraProjectKey);
  const [jiraSaved, setJiraSaved] = useState(false);

  useEffect(() => {
    setNotionApiKey(config.notionApiKey);
    setNotionDatabaseId(config.notionDatabaseId);
    setJiraDomain(config.jiraDomain);
    setJiraEmail(config.jiraEmail);
    setJiraApiToken(config.jiraApiToken);
    setJiraProjectKey(config.jiraProjectKey);
  }, [config]);

  const handleSaveNotion = (e: React.FormEvent) => {
    e.preventDefault();
    saveConfig({ notionApiKey, notionDatabaseId });
    setNotionSaved(true);
    setTimeout(() => setNotionSaved(false), 3000);
  };

  const handleSaveJira = (e: React.FormEvent) => {
    e.preventDefault();
    saveConfig({ jiraDomain, jiraEmail, jiraApiToken, jiraProjectKey });
    setJiraSaved(true);
    setTimeout(() => setJiraSaved(false), 3000);
  };

  return (
    <div className="flex flex-col min-h-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-[14px] text-foreground-muted">
          Manage your account and workspace integrations for Notion and Jira.
        </p>
      </header>

      <div className="flex-1 space-y-5">
        {/* Account section */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
              Account
            </span>
          </div>

          <div className="flex items-center gap-3 px-4 py-3.5">
            <User className="w-4 h-4 text-foreground-muted" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground">
                {isAnonymous || !user ? 'Guest Mode (Local-First)' : user.email || 'Signed In'}
              </p>
              <p className="text-xs text-foreground-muted mt-0.5">
                {isAnonymous || !user
                  ? 'Your work logs and integration keys are stored safely on this device.'
                  : 'Account linked'}
              </p>
            </div>
          </div>

          {(isAnonymous || !user) && (
            <div className="px-4 py-3 border-t border-border">
              <button
                onClick={() => setShowSignInModal(true)}
                className="flex items-center gap-2 text-xs font-medium text-primary hover:underline transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google or GitHub to sync across devices</span>
              </button>
            </div>
          )}
        </div>

        {/* Workspace Integrations */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
              Workspace Dispatchers
            </span>
            <span className="text-[11px] text-foreground-muted flex items-center gap-1">
              <KeyRound className="w-3 h-3" />
              Stored locally or via server/.env
            </span>
          </div>

          {/* Notion Integration */}
          <div className="border-b border-border">
            <button
              type="button"
              onClick={() => setOpenNotion(!openNotion)}
              className="flex items-center gap-3 w-full px-4 py-3.5 text-left hover:bg-surface-elevated/50 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-foreground-muted shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">Notion</p>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      isNotionReady
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-surface-elevated text-foreground-muted border-border'
                    }`}
                  >
                    {serverStatus.notionConfigured
                      ? 'Configured via .env'
                      : isNotionReady
                      ? 'Configured'
                      : 'Not Configured'}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  Push daily work logs as formatted pages into a Notion database.
                </p>
              </div>
              {openNotion ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted" />
              )}
            </button>

            {openNotion && (
              <form onSubmit={handleSaveNotion} className="px-4 pb-4 pt-1 space-y-3 bg-surface-elevated/30 border-t border-border/50">
                <div>
                  <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                    Internal Integration Token
                  </label>
                  <input
                    type="password"
                    value={notionApiKey}
                    onChange={(e) => setNotionApiKey(e.target.value)}
                    placeholder="secret_..."
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono text-foreground placeholder:text-foreground-muted/50 focus:outline-hidden focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                    Target Database ID
                  </label>
                  <input
                    type="text"
                    value={notionDatabaseId}
                    onChange={(e) => setNotionDatabaseId(e.target.value)}
                    placeholder="32-character database ID from your Notion page URL"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono text-foreground placeholder:text-foreground-muted/50 focus:outline-hidden focus:border-primary"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-foreground-muted">
                    Share the target database with your integration in Notion.
                  </span>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    {notionSaved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <span>Save Notion Config</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Jira Integration */}
          <div>
            <button
              type="button"
              onClick={() => setOpenJira(!openJira)}
              className="flex items-center gap-3 w-full px-4 py-3.5 text-left hover:bg-surface-elevated/50 transition-colors cursor-pointer"
            >
              <Briefcase className="w-4 h-4 text-foreground-muted shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">Jira Cloud</p>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      isJiraReady
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-surface-elevated text-foreground-muted border-border'
                    }`}
                  >
                    {serverStatus.jiraConfigured
                      ? 'Configured via .env'
                      : isJiraReady
                      ? 'Configured'
                      : 'Not Configured'}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  Create Jira tasks directly from your daily standup updates.
                </p>
              </div>
              {openJira ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted" />
              )}
            </button>

            {openJira && (
              <form onSubmit={handleSaveJira} className="px-4 pb-4 pt-1 space-y-3 bg-surface-elevated/30 border-t border-border/50">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                      Atlassian Domain
                    </label>
                    <input
                      type="text"
                      value={jiraDomain}
                      onChange={(e) => setJiraDomain(e.target.value)}
                      placeholder="yourcompany.atlassian.net"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono text-foreground placeholder:text-foreground-muted/50 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                      Project Key
                    </label>
                    <input
                      type="text"
                      value={jiraProjectKey}
                      onChange={(e) => setJiraProjectKey(e.target.value)}
                      placeholder="ENG or OPS"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono uppercase text-foreground placeholder:text-foreground-muted/50 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                      Atlassian Email
                    </label>
                    <input
                      type="email"
                      value={jiraEmail}
                      onChange={(e) => setJiraEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs text-foreground placeholder:text-foreground-muted/50 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                      API Token
                    </label>
                    <input
                      type="password"
                      value={jiraApiToken}
                      onChange={(e) => setJiraApiToken(e.target.value)}
                      placeholder="ATATT3xFfGF0..."
                      className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono text-foreground placeholder:text-foreground-muted/50 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-foreground-muted">
                    Generate an API token at id.atlassian.com.
                  </span>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    {jiraSaved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <span>Save Jira Config</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Sign Out */}
        {user && !isAnonymous && (
          <button
            onClick={signOut}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl bg-surface border border-border hover:bg-destructive/10 hover:border-destructive/30 transition-colors cursor-pointer group"
          >
            <LogOut className="w-4 h-4 text-foreground-muted group-hover:text-destructive transition-colors" />
            <span className="text-sm font-medium text-foreground group-hover:text-destructive transition-colors">
              Sign Out
            </span>
          </button>
        )}

        <p className="text-center text-xs text-foreground-muted pt-2 pb-6">
          Logit — Work Evidence & Daily Log
        </p>
      </div>

      <SignInModal
        isOpen={showSignInModal}
        onClose={() => setShowSignInModal(false)}
        title="Sign in to Logit"
        description="Sync your proof-of-work journal and reminders across all your devices."
      />
    </div>
  );
}
