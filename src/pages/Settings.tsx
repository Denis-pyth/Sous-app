import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LogOut,
  User,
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
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  useIntegrationConfig,
  type SlackChannelOption,
  type NotionDatabaseOption,
  type JiraProjectOption,
} from '../hooks/useIntegrationConfig';
import { SignInModal } from '../components/SignInModal';

function formatOAuthNotice(toolName: string, status: string): string {
  switch (status) {
    case 'connected':
      return `${toolName} connected! Pick your target below and you're ready for 1-click pushes.`;
    case 'signin_required':
      return `Please sign in first before connecting ${toolName}.`;
    case 'unconfigured':
      return `${toolName} OAuth app is not configured on this server yet.`;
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

  const [showSignInModal, setShowSignInModal] = useState(false);

  // Accordion states
  const [openSlack, setOpenSlack] = useState(false);
  const [openNotion, setOpenNotion] = useState(false);
  const [openJira, setOpenJira] = useState(false);
  const [openGcal, setOpenGcal] = useState(false);

  // Loaded dropdown options
  const [slackChannels, setSlackChannels] = useState<SlackChannelOption[]>([]);
  const [loadingSlackChannels, setLoadingSlackChannels] = useState(false);

  const [notionDatabases, setNotionDatabases] = useState<NotionDatabaseOption[]>([]);
  const [loadingNotionDbs, setLoadingNotionDbs] = useState(false);

  const [jiraProjects, setJiraProjects] = useState<JiraProjectOption[]>([]);
  const [loadingJiraProjects, setLoadingJiraProjects] = useState(false);

  // Callback notices
  const [slackBanner, setSlackBanner] = useState<string | null>(null);
  const [notionBanner, setNotionBanner] = useState<string | null>(null);
  const [jiraBanner, setJiraBanner] = useState<string | null>(null);
  const [gcalBanner, setGcalBanner] = useState<string | null>(null);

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

  // Load Slack channels when expanded & connected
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

  // Load Notion databases when expanded & connected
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

  // Load Jira projects when expanded & connected (or site changes)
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

  return (
    <div className="flex flex-col min-h-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-[14px] text-foreground-muted">
          Connect your Slack, Notion, Jira Cloud, and Google Calendar accounts in one click — no manual tokens needed.
        </p>
      </header>

      <div className="flex-1 space-y-5">
        {/* Account Section */}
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
                {isAnonymous || !user ? 'Guest Mode (Local-First)' : user.email || user.name || 'Signed In'}
              </p>
              <p className="text-xs text-foreground-muted mt-0.5">
                {isAnonymous || !user
                  ? 'Your work logs are saved locally on this device. Sign in to sync across devices.'
                  : 'Account linked & synced'}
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

        {/* Connected Workspaces (1-Click OAuth) */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
              Connected Workspaces
            </span>
            <span className="text-[11px] text-foreground-muted flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Encrypted OAuth 2.0
            </span>
          </div>

          {/* 1. Slack */}
          <div className="border-b border-border">
            <button
              type="button"
              onClick={() => setOpenSlack(!openSlack)}
              className="flex items-center gap-3 w-full px-4 py-3.5 text-left hover:bg-surface-elevated/50 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4 text-foreground-muted shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">Slack</p>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      slackConnection.connected
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-surface-elevated text-foreground-muted border-border'
                    }`}
                  >
                    {slackConnection.connected
                      ? `Connected · ${slackConnection.teamName || 'Workspace'}`
                      : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  {slackConnection.connected && slackConnection.channelName
                    ? `Posting standups to #${slackConnection.channelName.replace(/^#/, '')}`
                    : 'Post daily standups to any Slack channel in one click.'}
                </p>
              </div>
              {openSlack ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted" />
              )}
            </button>

            {openSlack && (
              <div className="px-4 pb-4 pt-3 space-y-3 bg-surface-elevated/30 border-t border-border/50">
                {slackBanner && (
                  <div className="px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary">
                    {slackBanner}
                  </div>
                )}

                {slackConnection.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                      <div className="flex items-center gap-2 text-xs text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Connected to <strong>{slackConnection.teamName || 'Slack Workspace'}</strong>
                          {slackConnection.channelName
                            ? ` (#${slackConnection.channelName.replace(/^#/, '')})`
                            : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={disconnectSlack}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Disconnect</span>
                      </button>
                    </div>

                    <div>
                      <label className="flex items-center gap-1 text-[11px] font-medium text-foreground-muted mb-1">
                        <Hash className="w-3 h-3" />
                        <span>Target Standup Channel</span>
                      </label>
                      {loadingSlackChannels ? (
                        <p className="text-xs text-foreground-muted">Loading channels…</p>
                      ) : slackChannels.length > 0 ? (
                        <select
                          value={slackConnection.channelId || ''}
                          onChange={(e) => {
                            const selected = slackChannels.find((c) => c.id === e.target.value);
                            if (selected) selectSlackChannel(selected.id, selected.name);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-hidden focus:border-primary"
                        >
                          <option value="" disabled>
                            Select a Slack channel…
                          </option>
                          {slackChannels.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {ch.isPrivate ? '🔒 ' : '#'}
                              {ch.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-[11px] text-foreground-muted">
                          Using default channel granted during Slack OAuth. Invite the app to a channel to switch targets.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-foreground-muted">
                      Link your Slack workspace in two clicks and pick your standup channel.
                    </p>
                    <button
                      type="button"
                      onClick={startSlackOAuth}
                      className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Connect Slack</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Notion */}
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
                      notionConnection.connected
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-surface-elevated text-foreground-muted border-border'
                    }`}
                  >
                    {notionConnection.connected
                      ? `Connected · ${notionConnection.workspaceName || 'Workspace'}`
                      : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  {notionConnection.connected && notionConnection.databaseName
                    ? `Saving daily logs to "${notionConnection.databaseName}"`
                    : 'Save formatted daily work logs directly into a Notion database.'}
                </p>
              </div>
              {openNotion ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted" />
              )}
            </button>

            {openNotion && (
              <div className="px-4 pb-4 pt-3 space-y-3 bg-surface-elevated/30 border-t border-border/50">
                {notionBanner && (
                  <div className="px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary">
                    {notionBanner}
                  </div>
                )}

                {notionConnection.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                      <div className="flex items-center gap-2 text-xs text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Connected to <strong>{notionConnection.workspaceName || 'Notion Workspace'}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={disconnectNotion}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Disconnect</span>
                      </button>
                    </div>

                    <div>
                      <label className="flex items-center gap-1 text-[11px] font-medium text-foreground-muted mb-1">
                        <Database className="w-3 h-3" />
                        <span>Target Notion Database</span>
                      </label>
                      {loadingNotionDbs ? (
                        <p className="text-xs text-foreground-muted">Loading databases…</p>
                      ) : notionDatabases.length > 0 ? (
                        <select
                          value={notionConnection.databaseId || ''}
                          onChange={(e) => {
                            const selected = notionDatabases.find((d) => d.id === e.target.value);
                            if (selected) selectNotionDatabase(selected.id, selected.title);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-hidden focus:border-primary"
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
                        <p className="text-[11px] text-foreground-muted">
                          No databases shared yet. Reconnect Notion and select at least one database during authorization.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-foreground-muted">
                      Connect your Notion workspace and pick which database receives your daily logs.
                    </p>
                    <button
                      type="button"
                      onClick={startNotionOAuth}
                      className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Connect Notion</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Jira Cloud */}
          <div className="border-b border-border">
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
                      jiraConnection.connected
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-surface-elevated text-foreground-muted border-border'
                    }`}
                  >
                    {jiraConnection.connected
                      ? `Connected · ${jiraConnection.siteName || 'Jira Cloud'}`
                      : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  {jiraConnection.connected && jiraConnection.projectKey
                    ? `Creating issues in ${jiraConnection.projectKey}${jiraConnection.projectName ? ` (${jiraConnection.projectName})` : ''}`
                    : 'Create Jira tasks directly from your daily standup updates.'}
                </p>
              </div>
              {openJira ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted" />
              )}
            </button>

            {openJira && (
              <div className="px-4 pb-4 pt-3 space-y-3 bg-surface-elevated/30 border-t border-border/50">
                {jiraBanner && (
                  <div className="px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary">
                    {jiraBanner}
                  </div>
                )}

                {jiraConnection.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                      <div className="flex items-center gap-2 text-xs text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Connected to <strong>{jiraConnection.siteName || 'Jira Cloud'}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={disconnectJira}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Disconnect</span>
                      </button>
                    </div>

                    {jiraConnection.sites.length > 1 && (
                      <div>
                        <label className="block text-[11px] font-medium text-foreground-muted mb-1">
                          Jira Site
                        </label>
                        <select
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
                          className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-hidden focus:border-primary"
                        >
                          {jiraConnection.sites.map((site) => (
                            <option key={site.id} value={site.id}>
                              {site.name} ({site.url})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="flex items-center gap-1 text-[11px] font-medium text-foreground-muted mb-1">
                        <FolderKanban className="w-3 h-3" />
                        <span>Target Jira Project</span>
                      </label>
                      {loadingJiraProjects ? (
                        <p className="text-xs text-foreground-muted">Loading projects…</p>
                      ) : jiraProjects.length > 0 ? (
                        <select
                          value={jiraConnection.projectKey || ''}
                          onChange={(e) => {
                            const proj = jiraProjects.find((p) => p.key === e.target.value);
                            if (proj) {
                              selectJiraTarget({
                                projectKey: proj.key,
                                projectName: proj.name,
                              });
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs text-foreground focus:outline-hidden focus:border-primary"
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
                        <p className="text-[11px] text-foreground-muted">
                          No accessible projects found on this Jira site.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-foreground-muted">
                      Connect Atlassian Jira Cloud with one click — tokens refresh automatically.
                    </p>
                    <button
                      type="button"
                      onClick={startJiraOAuth}
                      className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      <span>Connect Jira Cloud</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Google Calendar */}
          <div>
            <button
              type="button"
              onClick={() => setOpenGcal(!openGcal)}
              className="flex items-center gap-3 w-full px-4 py-3.5 text-left hover:bg-surface-elevated/50 transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-foreground-muted shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">Google Calendar</p>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      googleCalendarConnection.connected
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-surface-elevated text-foreground-muted border-border'
                    }`}
                  >
                    {googleCalendarConnection.connected
                      ? `Connected${googleCalendarConnection.email ? ` · ${googleCalendarConnection.email}` : ''}`
                      : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  Push reminders and extracted next steps directly onto your Google Calendar.
                </p>
              </div>
              {openGcal ? (
                <ChevronUp className="w-4 h-4 text-foreground-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-foreground-muted" />
              )}
            </button>

            {openGcal && (
              <div className="px-4 pb-4 pt-3 space-y-3 bg-surface-elevated/30 border-t border-border/50">
                {gcalBanner && (
                  <div className="px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary">
                    {gcalBanner}
                  </div>
                )}

                {googleCalendarConnection.connected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <div className="flex items-center gap-2 text-xs text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Connected to{' '}
                        <strong>{googleCalendarConnection.email || 'Primary Google Calendar'}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={disconnectGoogleCalendar}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-foreground-muted hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                    >
                      <Unlink className="w-3 h-3" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-foreground-muted">
                      Connect Google Calendar in one click so reminders sync to your schedule automatically.
                    </p>
                    <button
                      type="button"
                      onClick={startGoogleCalendarOAuth}
                      className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Connect Google Calendar</span>
                    </button>
                  </div>
                )}
              </div>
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
