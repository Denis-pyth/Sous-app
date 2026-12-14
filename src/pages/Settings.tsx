import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LogOut,
  LogIn,
  FileText,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Send,
  Hash,
  Database,
  FolderKanban,
  Unlink,
  ShieldCheck,
  Calendar,
  Sun,
  Moon,
  Monitor,
  Download,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import {
  useIntegrationConfig,
  type SlackChannelOption,
  type NotionDatabaseOption,
  type JiraProjectOption,
} from '../hooks/useIntegrationConfig';

function formatOAuthNotice(toolName: string, status: string): string {
  switch (status) {
    case 'connected':
      return `${toolName} connected. Choose your target below to start syncing in one click.`;
    case 'signin_required':
      return `Please sign in before connecting ${toolName}.`;
    case 'unconfigured':
      return `${toolName} OAuth is not configured on this server yet.`;
    case 'db_offline':
      return `Database is currently offline — start PostgreSQL to save your ${toolName} connection.`;
    case 'cancelled':
      return `${toolName} connection was cancelled.`;
    default:
      return `Could not complete ${toolName} connection. Please try again.`;
  }
}

export function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAnonymous, signOut } = useAuth();
  const { preference, systemTheme, setPreference } = useTheme();
  const { logs } = useWorkJournal();
  const {
    slackConnection,
    notionConnection,
    jiraConnection,
    googleCalendarConnection,
    refreshSlackConnection,
    refreshNotionConnection,
    refreshJiraConnection,
    refreshGoogleCalendarConnection,
    startSlackOAuth,
    fetchSlackChannels,
    selectSlackChannel,
    disconnectSlack,
    startNotionOAuth,
    fetchNotionDatabases,
    selectNotionDatabase,
    disconnectNotion,
    startJiraOAuth,
    fetchJiraProjects,
    selectJiraTarget,
    disconnectJira,
    startGoogleCalendarOAuth,
    disconnectGoogleCalendar,
  } = useIntegrationConfig();

  const [openNotion, setOpenNotion] = useState(false);
  const [openJira, setOpenJira] = useState(false);
  const [openGcal, setOpenGcal] = useState(false);
  const [openSlack, setOpenSlack] = useState(false);

  const [slackChannels, setSlackChannels] = useState<SlackChannelOption[]>([]);
  const [loadingSlackChannels, setLoadingSlackChannels] = useState(false);

  const [notionDatabases, setNotionDatabases] = useState<NotionDatabaseOption[]>([]);
  const [loadingNotionDbs, setLoadingNotionDbs] = useState(false);

  const [jiraProjects, setJiraProjects] = useState<JiraProjectOption[]>([]);
  const [loadingJiraProjects, setLoadingJiraProjects] = useState(false);

  const [slackBanner, setSlackBanner] = useState<string | null>(null);
  const [notionBanner, setNotionBanner] = useState<string | null>(null);
  const [jiraBanner, setJiraBanner] = useState<string | null>(null);
  const [gcalBanner, setGcalBanner] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Handle OAuth callback query parameters (?slack=..., ?notion=..., ?jira=..., ?gcal=...)
  useEffect(() => {
    const slackParam = searchParams.get('slack');
    const notionParam = searchParams.get('notion');
    const jiraParam = searchParams.get('jira');
    const gcalParam = searchParams.get('gcal');

    if (!slackParam && !notionParam && !jiraParam && !gcalParam) return;

    if (slackParam) {
      setOpenSlack(true);
      setSlackBanner(formatOAuthNotice('Slack', slackParam));
      if (slackParam === 'connected') refreshSlackConnection();
      searchParams.delete('slack');
    }
    if (notionParam) {
      setOpenNotion(true);
      setNotionBanner(formatOAuthNotice('Notion', notionParam));
      if (notionParam === 'connected') refreshNotionConnection();
      searchParams.delete('notion');
    }
    if (jiraParam) {
      setOpenJira(true);
      setJiraBanner(formatOAuthNotice('Jira Cloud', jiraParam));
      if (jiraParam === 'connected') refreshJiraConnection();
      searchParams.delete('jira');
    }
    if (gcalParam) {
      setOpenGcal(true);
      setGcalBanner(formatOAuthNotice('Google Calendar', gcalParam));
      if (gcalParam === 'connected') refreshGoogleCalendarConnection();
      searchParams.delete('gcal');
    }

    setSearchParams(searchParams, { replace: true });
  }, [
    searchParams,
    setSearchParams,
    refreshSlackConnection,
    refreshNotionConnection,
    refreshJiraConnection,
    refreshGoogleCalendarConnection,
  ]);

  useEffect(() => {
    if (!openSlack || !slackConnection.connected) return;
    let cancelled = false;
    setLoadingSlackChannels(true);
    fetchSlackChannels()
      .then((list) => {
        if (!cancelled) setSlackChannels(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlackChannels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [openSlack, slackConnection.connected, fetchSlackChannels]);

  useEffect(() => {
    if (!openNotion || !notionConnection.connected) return;
    let cancelled = false;
    setLoadingNotionDbs(true);
    fetchNotionDatabases()
      .then((list) => {
        if (!cancelled) setNotionDatabases(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingNotionDbs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [openNotion, notionConnection.connected, fetchNotionDatabases]);

  useEffect(() => {
    if (!openJira || !jiraConnection.connected || !jiraConnection.cloudId) return;
    let cancelled = false;
    setLoadingJiraProjects(true);
    fetchJiraProjects(jiraConnection.cloudId)
      .then((list) => {
        if (!cancelled) setJiraProjects(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingJiraProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [openJira, jiraConnection.connected, jiraConnection.cloudId, fetchJiraProjects]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sekh-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${logs.length} journal entries as JSON.`);
    setTimeout(() => setExportNotice(null), 3500);
  };

  const handleExportMarkdown = () => {
    const md = logs.map((l) => `# ${l.logDate}\n\n${l.statusUpdate}\n`).join('\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sekh-journal-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${logs.length} journal entries as Markdown.`);
    setTimeout(() => setExportNotice(null), 3500);
  };

  const themeOptions: { id: ThemePreference; label: string; sub: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', sub: 'Warm paper surfaces', icon: Sun },
    { id: 'dark', label: 'Dark', sub: 'Deep pine charcoal', icon: Moon },
    {
      id: 'system',
      label: 'System',
      sub: `Currently ${systemTheme}`,
      icon: Monitor,
    },
  ];

  const userInitial = (user?.name || user?.email || 'G').charAt(0).toUpperCase();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      <header>
        <h1 className="font-heading text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] text-foreground">
          Settings
        </h1>
        <p className="text-[15px] text-foreground-muted mt-1">
          Manage your account, appearance, connected workspaces, and data exports.
        </p>
      </header>

      {/* 1. Account */}
      <section className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle">
          <h2 className="font-heading text-[14px] font-semibold text-foreground">Account</h2>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-full bg-primary text-primary-foreground font-heading font-semibold text-[16px] flex items-center justify-center shrink-0">
              {userInitial}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-foreground truncate">
                {isAnonymous || !user ? 'Guest mode (Local-first)' : user.name || 'Signed in'}
              </p>
              <p className="text-[13px] text-foreground-muted truncate mt-0.5">
                {isAnonymous || !user
                  ? 'Entries save locally on this device. Sign in to sync across devices.'
                  : user.email || 'Account linked & synced'}
              </p>
            </div>
          </div>

          {isAnonymous || !user ? (
            <Link
              to="/auth"
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors shrink-0"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-border bg-surface hover:bg-destructive-muted hover:text-destructive hover:border-destructive/30 text-[13px] font-medium text-foreground transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Appearance */}
      <section className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle">
          <h2 className="font-heading text-[14px] font-semibold text-foreground">Appearance</h2>
        </div>

        <div className="p-5">
          <div
            role="radiogroup"
            aria-label="Theme preference"
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            {themeOptions.map(({ id, label, sub, icon: Icon }) => {
              const selected = preference === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPreference(id)}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-primary-subtle border-primary text-foreground'
                      : 'bg-surface hover:bg-surface-elevated border-border text-foreground-muted hover:text-foreground'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${selected ? 'text-primary' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-foreground">{label}</span>
                    <span className="block text-[12px] text-foreground-muted mt-0.5">{sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Connected Integrations (Notion, Jira Cloud, Google Calendar, Slack) */}
      <section className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle flex items-center justify-between gap-2">
          <h2 className="font-heading text-[14px] font-semibold text-foreground">Integrations</h2>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>Encrypted OAuth 2.0</span>
          </span>
        </div>

        <div className="divide-y divide-border">
          {/* Notion */}
          <div>
            <button
              type="button"
              onClick={() => setOpenNotion(!openNotion)}
              aria-expanded={openNotion}
              className="flex items-center gap-3.5 w-full px-5 py-4 text-left hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-surface-elevated text-primary flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-foreground">Notion</span>
                  <span
                    className={`text-[12px] font-medium ${
                      notionConnection.connected ? 'text-success' : 'text-foreground-muted'
                    }`}
                  >
                    {notionConnection.connected
                      ? `Connected · ${notionConnection.workspaceName || 'Workspace'}`
                      : 'Not connected'}
                  </span>
                </div>
                <p className="text-[13px] text-foreground-muted mt-0.5">
                  {notionConnection.connected && notionConnection.databaseName
                    ? `Saving daily logs to "${notionConnection.databaseName}"`
                    : 'Save formatted daily work logs directly into a Notion database.'}
                </p>
              </div>
              {openNotion ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              )}
            </button>

            {openNotion && (
              <div className="px-5 pb-5 pt-3 space-y-3.5 bg-surface-subtle border-t border-border">
                {notionBanner && (
                  <p className="px-3.5 py-2.5 rounded-lg bg-primary-subtle border border-primary-border text-[13px] text-primary">
                    {notionBanner}
                  </p>
                )}

                {notionConnection.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-success-subtle border border-primary-border">
                      <div className="flex items-center gap-2 text-[13px] text-success">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          Connected to{' '}
                          <strong>{notionConnection.workspaceName || 'Notion Workspace'}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={disconnectNotion}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive-muted transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Disconnect</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="notion-db-select"
                        className="flex items-center gap-1.5 text-[13px] font-medium text-foreground"
                      >
                        <Database className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        <span>Target Notion database</span>
                      </label>
                      {loadingNotionDbs ? (
                        <p className="text-[13px] text-foreground-muted">Loading databases…</p>
                      ) : notionDatabases.length > 0 ? (
                        <select
                          id="notion-db-select"
                          value={notionConnection.databaseId || ''}
                          onChange={(e) => {
                            const selected = notionDatabases.find((d) => d.id === e.target.value);
                            if (selected) selectNotionDatabase(selected.id, selected.title);
                          }}
                          className="w-full h-10 px-3 rounded-lg bg-surface border border-border text-[13px] text-foreground"
                        >
                          <option value="" disabled>
                            Select a Notion database…
                          </option>
                          {notionDatabases.map((dbItem) => (
                            <option key={dbItem.id} value={dbItem.id}>
                              {dbItem.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-[13px] text-foreground-muted">
                          No databases shared yet. Reconnect Notion and select at least one database.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-[13px] text-foreground-muted">
                      Connect your Notion workspace and pick which database receives your daily logs.
                    </p>
                    <button
                      type="button"
                      onClick={startNotionOAuth}
                      className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Connect Notion
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Jira Cloud */}
          <div>
            <button
              type="button"
              onClick={() => setOpenJira(!openJira)}
              aria-expanded={openJira}
              className="flex items-center gap-3.5 w-full px-5 py-4 text-left hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-surface-elevated text-primary flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-foreground">Jira Cloud</span>
                  <span
                    className={`text-[12px] font-medium ${
                      jiraConnection.connected ? 'text-success' : 'text-foreground-muted'
                    }`}
                  >
                    {jiraConnection.connected
                      ? `Connected · ${jiraConnection.siteName || 'Jira Cloud'}`
                      : 'Not connected'}
                  </span>
                </div>
                <p className="text-[13px] text-foreground-muted mt-0.5">
                  {jiraConnection.connected && jiraConnection.projectKey
                    ? `Creating issues in ${jiraConnection.projectKey}${
                        jiraConnection.projectName ? ` (${jiraConnection.projectName})` : ''
                      }`
                    : 'Create Jira tasks directly from your daily updates.'}
                </p>
              </div>
              {openJira ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              )}
            </button>

            {openJira && (
              <div className="px-5 pb-5 pt-3 space-y-3.5 bg-surface-subtle border-t border-border">
                {jiraBanner && (
                  <p className="px-3.5 py-2.5 rounded-lg bg-primary-subtle border border-primary-border text-[13px] text-primary">
                    {jiraBanner}
                  </p>
                )}

                {jiraConnection.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-success-subtle border border-primary-border">
                      <div className="flex items-center gap-2 text-[13px] text-success">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          Connected to <strong>{jiraConnection.siteName || 'Jira Cloud'}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={disconnectJira}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive-muted transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Disconnect</span>
                      </button>
                    </div>

                    {jiraConnection.sites.length > 1 && (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="jira-site-select"
                          className="block text-[13px] font-medium text-foreground"
                        >
                          Jira site
                        </label>
                        <select
                          id="jira-site-select"
                          value={jiraConnection.cloudId || ''}
                          onChange={(e) => {
                            const site = jiraConnection.sites.find((s) => s.id === e.target.value);
                            if (site) {
                              selectJiraTarget({
                                cloudId: site.id,
                                siteName: site.name,
                                siteUrl: site.url,
                                projectKey: '',
                                projectName: '',
                              });
                            }
                          }}
                          className="w-full h-10 px-3 rounded-lg bg-surface border border-border text-[13px] text-foreground"
                        >
                          {jiraConnection.sites.map((site) => (
                            <option key={site.id} value={site.id}>
                              {site.name} ({site.url})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="jira-project-select"
                        className="flex items-center gap-1.5 text-[13px] font-medium text-foreground"
                      >
                        <FolderKanban className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        <span>Target Jira project</span>
                      </label>
                      {loadingJiraProjects ? (
                        <p className="text-[13px] text-foreground-muted">Loading projects…</p>
                      ) : jiraProjects.length > 0 ? (
                        <select
                          id="jira-project-select"
                          value={jiraConnection.projectKey || ''}
                          onChange={(e) => {
                            const proj = jiraProjects.find((p) => p.key === e.target.value);
                            if (proj) {
                              selectJiraTarget({ projectKey: proj.key, projectName: proj.name });
                            }
                          }}
                          className="w-full h-10 px-3 rounded-lg bg-surface border border-border text-[13px] text-foreground"
                        >
                          <option value="" disabled>
                            Select a Jira project…
                          </option>
                          {jiraProjects.map((proj) => (
                            <option key={proj.key} value={proj.key}>
                              {proj.key} — {proj.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-[13px] text-foreground-muted">
                          No accessible projects found on this Jira site.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-[13px] text-foreground-muted">
                      Connect Atlassian Jira Cloud in one click — refresh tokens rotate automatically.
                    </p>
                    <button
                      type="button"
                      onClick={startJiraOAuth}
                      className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Connect Jira Cloud
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Google Calendar */}
          <div>
            <button
              type="button"
              onClick={() => setOpenGcal(!openGcal)}
              aria-expanded={openGcal}
              className="flex items-center gap-3.5 w-full px-5 py-4 text-left hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-surface-elevated text-primary flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-foreground">Google Calendar</span>
                  <span
                    className={`text-[12px] font-medium ${
                      googleCalendarConnection.connected ? 'text-success' : 'text-foreground-muted'
                    }`}
                  >
                    {googleCalendarConnection.connected
                      ? `Connected${
                          googleCalendarConnection.email
                            ? ` · ${googleCalendarConnection.email}`
                            : ''
                        }`
                      : 'Not connected'}
                  </span>
                </div>
                <p className="text-[13px] text-foreground-muted mt-0.5">
                  Push reminders and extracted next steps directly onto your calendar.
                </p>
              </div>
              {openGcal ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              )}
            </button>

            {openGcal && (
              <div className="px-5 pb-5 pt-3 space-y-3.5 bg-surface-subtle border-t border-border">
                {gcalBanner && (
                  <p className="px-3.5 py-2.5 rounded-lg bg-primary-subtle border border-primary-border text-[13px] text-primary">
                    {gcalBanner}
                  </p>
                )}

                {googleCalendarConnection.connected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-success-subtle border border-primary-border">
                    <div className="flex items-center gap-2 text-[13px] text-success">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Connected to{' '}
                        <strong>
                          {googleCalendarConnection.email || 'Primary Google Calendar'}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={disconnectGoogleCalendar}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive-muted transition-colors cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-[13px] text-foreground-muted">
                      Connect Google Calendar so reminders sync to your schedule in one click.
                    </p>
                    <button
                      type="button"
                      onClick={startGoogleCalendarOAuth}
                      className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Connect Google Calendar
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Slack */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSlack(!openSlack)}
              aria-expanded={openSlack}
              className="flex items-center gap-3.5 w-full px-5 py-4 text-left hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-surface-elevated text-primary flex items-center justify-center shrink-0">
                <Send className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-foreground">Slack</span>
                  <span
                    className={`text-[12px] font-medium ${
                      slackConnection.connected ? 'text-success' : 'text-foreground-muted'
                    }`}
                  >
                    {slackConnection.connected
                      ? `Connected · ${slackConnection.teamName || 'Workspace'}`
                      : 'Not connected'}
                  </span>
                </div>
                <p className="text-[13px] text-foreground-muted mt-0.5">
                  {slackConnection.connected && slackConnection.channelName
                    ? `Posting updates to #${slackConnection.channelName.replace(/^#/, '')}`
                    : 'Post compiled daily standups to any Slack channel in one click.'}
                </p>
              </div>
              {openSlack ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted shrink-0" aria-hidden="true" />
              )}
            </button>

            {openSlack && (
              <div className="px-5 pb-5 pt-3 space-y-3.5 bg-surface-subtle border-t border-border">
                {slackBanner && (
                  <p className="px-3.5 py-2.5 rounded-lg bg-primary-subtle border border-primary-border text-[13px] text-primary">
                    {slackBanner}
                  </p>
                )}

                {slackConnection.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-success-subtle border border-primary-border">
                      <div className="flex items-center gap-2 text-[13px] text-success">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          Connected to{' '}
                          <strong>{slackConnection.teamName || 'Slack Workspace'}</strong>
                          {slackConnection.channelName
                            ? ` (#${slackConnection.channelName.replace(/^#/, '')})`
                            : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={disconnectSlack}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive-muted transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Disconnect</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="slack-channel-select"
                        className="flex items-center gap-1.5 text-[13px] font-medium text-foreground"
                      >
                        <Hash className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        <span>Target standup channel</span>
                      </label>
                      {loadingSlackChannels ? (
                        <p className="text-[13px] text-foreground-muted">Loading channels…</p>
                      ) : slackChannels.length > 0 ? (
                        <select
                          id="slack-channel-select"
                          value={slackConnection.channelId || ''}
                          onChange={(e) => {
                            const selected = slackChannels.find((c) => c.id === e.target.value);
                            if (selected) selectSlackChannel(selected.id, selected.name);
                          }}
                          className="w-full h-10 px-3 rounded-lg bg-surface border border-border text-[13px] text-foreground"
                        >
                          <option value="" disabled>
                            Select a Slack channel…
                          </option>
                          {slackChannels.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {ch.isPrivate ? 'Private: ' : '#'}
                              {ch.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-[13px] text-foreground-muted">
                          Using default channel granted during authorization.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-[13px] text-foreground-muted">
                      Link your Slack workspace and select your team&apos;s standup channel.
                    </p>
                    <button
                      type="button"
                      onClick={startSlackOAuth}
                      className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Connect Slack
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Data & Export */}
      <section className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle">
          <h2 className="font-heading text-[14px] font-semibold text-foreground">Data &amp; export</h2>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">
              Download your work history anytime
            </p>
            <p className="text-[13px] text-foreground-muted mt-0.5 tabular-nums">
              {logs.length} journal {logs.length === 1 ? 'entry' : 'entries'} stored locally on this device.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
              <span>JSON backup</span>
            </button>
          </div>
        </div>

        {exportNotice && (
          <div
            role="status"
            className="px-5 py-2.5 bg-primary-subtle border-t border-primary-border text-[13px] text-primary font-medium"
          >
            {exportNotice}
          </div>
        )}
      </section>

      <p className="text-center text-[13px] text-foreground-muted pt-2 pb-4">
        SEKH — Your work. Documented.
      </p>
    </div>
  );
}
