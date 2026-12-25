import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LogOut,
  LogIn,
  FileText,
  Briefcase,
  Send,
  Calendar,
  Hash,
  Database,
  FolderKanban,
  Unlink,
  ShieldCheck,
  Sun,
  Moon,
  Monitor,
  Download,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import {
  buildJournalMarkdown,
  exportAsMarkdown,
  exportAsPdf,
  exportAsWordDoc,
} from '../lib/exportDocument';
import {
  useIntegrationConfig,
  type SlackChannelOption,
  type NotionDatabaseOption,
  type JiraProjectOption,
} from '../hooks/useIntegrationConfig';

function formatOAuthNotice(toolName: string, status: string): string {
  switch (status) {
    case 'connected':
      return `${toolName} connected. Choose your target below to sync in one click.`;
    case 'signin_required':
      return `Please sign in before connecting ${toolName}.`;
    case 'unconfigured':
      return `${toolName} OAuth is not configured on this server yet.`;
    case 'db_offline':
      return `Database is currently offline — unable to save your ${toolName} connection.`;
    case 'cancelled':
      return `${toolName} connection was cancelled.`;
    default:
      return `Could not complete ${toolName} connection. Please try again.`;
  }
}

export function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAnonymous, signOut } = useAuth();
  const { preference, setPreference } = useTheme();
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

  const [configNotion, setConfigNotion] = useState(false);
  const [configJira, setConfigJira] = useState(false);
  const [configSlack, setConfigSlack] = useState(false);

  const [slackChannels, setSlackChannels] = useState<SlackChannelOption[]>([]);
  const [loadingSlackChannels, setLoadingSlackChannels] = useState(false);

  const [notionDatabases, setNotionDatabases] = useState<NotionDatabaseOption[]>([]);
  const [loadingNotionDbs, setLoadingNotionDbs] = useState(false);

  const [jiraProjects, setJiraProjects] = useState<JiraProjectOption[]>([]);
  const [loadingJiraProjects, setLoadingJiraProjects] = useState(false);

  const [banners, setBanners] = useState<{
    notion?: string;
    jira?: string;
    slack?: string;
    gcal?: string;
  }>({});
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Handle OAuth callback query parameters (?slack=..., ?notion=..., ?jira=..., ?gcal=...)
  useEffect(() => {
    const slackParam = searchParams.get('slack');
    const notionParam = searchParams.get('notion');
    const jiraParam = searchParams.get('jira');
    const gcalParam = searchParams.get('gcal');

    if (!slackParam && !notionParam && !jiraParam && !gcalParam) return;

    const nextBanners: typeof banners = {};
    if (slackParam) {
      setConfigSlack(true);
      nextBanners.slack = formatOAuthNotice('Slack', slackParam);
      if (slackParam === 'connected') refreshSlackConnection();
      searchParams.delete('slack');
    }
    if (notionParam) {
      setConfigNotion(true);
      nextBanners.notion = formatOAuthNotice('Notion', notionParam);
      if (notionParam === 'connected') refreshNotionConnection();
      searchParams.delete('notion');
    }
    if (jiraParam) {
      setConfigJira(true);
      nextBanners.jira = formatOAuthNotice('Jira Cloud', jiraParam);
      if (jiraParam === 'connected') refreshJiraConnection();
      searchParams.delete('jira');
    }
    if (gcalParam) {
      nextBanners.gcal = formatOAuthNotice('Google Calendar', gcalParam);
      if (gcalParam === 'connected') refreshGoogleCalendarConnection();
      searchParams.delete('gcal');
    }

    setBanners((prev) => ({ ...prev, ...nextBanners }));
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
    if (!configSlack || !slackConnection.connected) return;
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
  }, [configSlack, slackConnection.connected, fetchSlackChannels]);

  useEffect(() => {
    if (!configNotion || !notionConnection.connected) return;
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
  }, [configNotion, notionConnection.connected, fetchNotionDatabases]);

  useEffect(() => {
    if (!configJira || !jiraConnection.connected || !jiraConnection.cloudId) return;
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
  }, [configJira, jiraConnection.connected, jiraConnection.cloudId, fetchJiraProjects]);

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

  const handleExportPdf = () => {
    const md = buildJournalMarkdown(logs);
    exportAsPdf({
      title: 'Work Journal',
      subtitle: `${logs.length} documented ${logs.length === 1 ? 'entry' : 'entries'}`,
      markdown: md,
    });
  };

  const handleExportWord = () => {
    const md = buildJournalMarkdown(logs);
    exportAsWordDoc({
      filename: `sekh-work-journal-${new Date().toISOString().split('T')[0]}.doc`,
      title: 'Work Journal',
      subtitle: `${logs.length} documented ${logs.length === 1 ? 'entry' : 'entries'}`,
      markdown: md,
    });
    setExportNotice(`Exported ${logs.length} journal entries as Word (.doc).`);
    setTimeout(() => setExportNotice(null), 3500);
  };

  const handleExportMarkdown = () => {
    const md = buildJournalMarkdown(logs);
    exportAsMarkdown(`sekh-journal-${new Date().toISOString().split('T')[0]}.md`, md);
    setExportNotice(`Exported ${logs.length} journal entries as Markdown.`);
    setTimeout(() => setExportNotice(null), 3500);
  };

  const themeOptions: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  const userInitial = (user?.name || user?.email || 'G').charAt(0).toUpperCase();

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-8 py-6 lg:py-8 space-y-8">
      {/* Header: Settings + Light / Dark / System Segmented Toggle */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">
          Settings
        </h1>

        <div
          role="radiogroup"
          aria-label="Theme preference"
          className="inline-flex items-center p-0.5 rounded-[8px] bg-surface-2 border border-line w-fit"
        >
          {themeOptions.map(({ id, label, icon: Icon }) => {
            const selected = preference === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPreference(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                  selected
                    ? 'bg-surface text-ink font-semibold shadow-sm'
                    : 'text-ink-muted hover:text-ink font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Neutral Account Summary Strip (No fake billing upgrade button) */}
      <section className="rounded-[10px] bg-surface border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-full bg-accent-bg border border-accent-border text-accent font-semibold text-[16px] flex items-center justify-center shrink-0">
            {userInitial}
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-ink truncate">
              {isAnonymous || !user ? 'Guest mode (local-first)' : user.name || 'Signed in'}
            </p>
            <p className="text-[13px] text-ink-muted mt-0.5 leading-snug">
              {isAnonymous || !user ? (
                <>
                  <span className="sekh-tabular">{logs.length}</span> local{' '}
                  {logs.length === 1 ? 'entry' : 'entries'} · sign in free to sync across devices
                </>
              ) : (
                <>
                  {user.email || 'Account connected'} ·{' '}
                  <span className="sekh-tabular">{logs.length}</span>{' '}
                  {logs.length === 1 ? 'entry' : 'entries'}
                </>
              )}
            </p>
          </div>
        </div>

        {isAnonymous || !user ? (
          <Link
            to="/auth"
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13px] font-semibold transition-colors shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign in free</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[8px] border border-line bg-surface hover:bg-danger-bg hover:text-danger hover:border-danger/30 text-[13px] font-medium text-ink transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        )}
      </section>

      {/* 2x2 Grid of Encrypted OAuth Integration Cards */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-semibold text-ink">Integrations</h2>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>Encrypted OAuth 2.0</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Notion */}
          <article className="rounded-[10px] bg-surface border border-line p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[8px] bg-surface-2 border border-line text-ink flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-semibold text-ink">Notion</h3>
                    <p
                      className={`text-[12px] ${
                        notionConnection.connected ? 'text-accent font-medium' : 'text-ink-muted'
                      }`}
                    >
                      {notionConnection.connected
                        ? `Connected · ${notionConnection.workspaceName || 'Workspace'}`
                        : 'Not connected'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-ink-secondary leading-relaxed">
                {notionConnection.connected && notionConnection.databaseName
                  ? `Saving daily logs to "${notionConnection.databaseName}".`
                  : 'Save formatted daily work logs directly into a Notion database.'}
              </p>

              {banners.notion && (
                <p className="px-3 py-2 rounded-[6px] bg-accent-bg border border-accent-border text-[12.5px] text-accent">
                  {banners.notion}
                </p>
              )}

              {configNotion && notionConnection.connected && (
                <div className="pt-2 border-t border-line-subtle space-y-1.5">
                  <label
                    htmlFor="notion-db-select"
                    className="flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary"
                  >
                    <Database className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>Target database</span>
                  </label>
                  {loadingNotionDbs ? (
                    <p className="text-[12.5px] text-ink-muted">Loading databases…</p>
                  ) : notionDatabases.length > 0 ? (
                    <select
                      id="notion-db-select"
                      value={notionConnection.databaseId || ''}
                      onChange={(e) => {
                        const selected = notionDatabases.find((d) => d.id === e.target.value);
                        if (selected) selectNotionDatabase(selected.id, selected.title);
                      }}
                      className="w-full h-9 px-2.5 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink"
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
                    <p className="text-[12px] text-ink-muted">
                      No databases shared yet. Reconnect and select at least one database.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
              {notionConnection.connected ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfigNotion((v) => !v)}
                    className="h-8 px-3 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-medium text-ink cursor-pointer"
                  >
                    {configNotion ? 'Done' : 'Change target'}
                  </button>
                  <button
                    type="button"
                    onClick={disconnectNotion}
                    className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-[6px] text-[12px] font-medium text-ink-muted hover:text-danger hover:bg-danger-bg cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Disconnect</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={startNotionOAuth}
                  className="h-8 px-3.5 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  Connect
                </button>
              )}
            </div>
          </article>

          {/* Slack */}
          <article className="rounded-[10px] bg-surface border border-line p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[8px] bg-surface-2 border border-line text-ink flex items-center justify-center shrink-0">
                    <Send className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-semibold text-ink">Slack</h3>
                    <p
                      className={`text-[12px] ${
                        slackConnection.connected ? 'text-accent font-medium' : 'text-ink-muted'
                      }`}
                    >
                      {slackConnection.connected
                        ? `Connected · ${slackConnection.teamName || 'Workspace'}`
                        : 'Not connected'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-ink-secondary leading-relaxed">
                {slackConnection.connected && slackConnection.channelName
                  ? `Posting standups to #${slackConnection.channelName.replace(/^#/, '')}.`
                  : 'Post compiled daily standups to any Slack channel in one click.'}
              </p>

              {banners.slack && (
                <p className="px-3 py-2 rounded-[6px] bg-accent-bg border border-accent-border text-[12.5px] text-accent">
                  {banners.slack}
                </p>
              )}

              {configSlack && slackConnection.connected && (
                <div className="pt-2 border-t border-line-subtle space-y-1.5">
                  <label
                    htmlFor="slack-channel-select"
                    className="flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary"
                  >
                    <Hash className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>Target channel</span>
                  </label>
                  {loadingSlackChannels ? (
                    <p className="text-[12.5px] text-ink-muted">Loading channels…</p>
                  ) : slackChannels.length > 0 ? (
                    <select
                      id="slack-channel-select"
                      value={slackConnection.channelId || ''}
                      onChange={(e) => {
                        const selected = slackChannels.find((c) => c.id === e.target.value);
                        if (selected) selectSlackChannel(selected.id, selected.name);
                      }}
                      className="w-full h-9 px-2.5 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink"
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
                    <p className="text-[12px] text-ink-muted">
                      Using default channel granted during authorization.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
              {slackConnection.connected ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfigSlack((v) => !v)}
                    className="h-8 px-3 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-medium text-ink cursor-pointer"
                  >
                    {configSlack ? 'Done' : 'Change channel'}
                  </button>
                  <button
                    type="button"
                    onClick={disconnectSlack}
                    className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-[6px] text-[12px] font-medium text-ink-muted hover:text-danger hover:bg-danger-bg cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Disconnect</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={startSlackOAuth}
                  className="h-8 px-3.5 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  Connect
                </button>
              )}
            </div>
          </article>

          {/* Jira Cloud */}
          <article className="rounded-[10px] bg-surface border border-line p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[8px] bg-surface-2 border border-line text-ink flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-semibold text-ink">Jira Cloud</h3>
                    <p
                      className={`text-[12px] ${
                        jiraConnection.connected ? 'text-accent font-medium' : 'text-ink-muted'
                      }`}
                    >
                      {jiraConnection.connected
                        ? `Connected · ${jiraConnection.siteName || 'Jira Cloud'}`
                        : 'Not connected'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-ink-secondary leading-relaxed">
                {jiraConnection.connected && jiraConnection.projectKey
                  ? `Creating issues in ${jiraConnection.projectKey}${
                      jiraConnection.projectName ? ` (${jiraConnection.projectName})` : ''
                    }.`
                  : 'Create Jira issues directly from compiled daily updates.'}
              </p>

              {banners.jira && (
                <p className="px-3 py-2 rounded-[6px] bg-accent-bg border border-accent-border text-[12.5px] text-accent">
                  {banners.jira}
                </p>
              )}

              {configJira && jiraConnection.connected && (
                <div className="pt-2 border-t border-line-subtle space-y-2.5">
                  {jiraConnection.sites.length > 1 && (
                    <div className="space-y-1">
                      <label
                        htmlFor="jira-site-select"
                        className="block text-[12px] font-medium text-ink-secondary"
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
                        className="w-full h-9 px-2.5 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink"
                      >
                        {jiraConnection.sites.map((site) => (
                          <option key={site.id} value={site.id}>
                            {site.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label
                      htmlFor="jira-project-select"
                      className="flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary"
                    >
                      <FolderKanban className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                      <span>Target project</span>
                    </label>
                    {loadingJiraProjects ? (
                      <p className="text-[12.5px] text-ink-muted">Loading projects…</p>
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
                        className="w-full h-9 px-2.5 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink"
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
                      <p className="text-[12px] text-ink-muted">
                        No accessible projects found on this site.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
              {jiraConnection.connected ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfigJira((v) => !v)}
                    className="h-8 px-3 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-medium text-ink cursor-pointer"
                  >
                    {configJira ? 'Done' : 'Change project'}
                  </button>
                  <button
                    type="button"
                    onClick={disconnectJira}
                    className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-[6px] text-[12px] font-medium text-ink-muted hover:text-danger hover:bg-danger-bg cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Disconnect</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={startJiraOAuth}
                  className="h-8 px-3.5 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  Connect
                </button>
              )}
            </div>
          </article>

          {/* Google Calendar */}
          <article className="rounded-[10px] bg-surface border border-line p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[8px] bg-surface-2 border border-line text-ink flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-semibold text-ink">Google Calendar</h3>
                    <p
                      className={`text-[12px] ${
                        googleCalendarConnection.connected
                          ? 'text-accent font-medium'
                          : 'text-ink-muted'
                      }`}
                    >
                      {googleCalendarConnection.connected
                        ? `Connected${
                            googleCalendarConnection.email
                              ? ` · ${googleCalendarConnection.email}`
                              : ''
                          }`
                        : 'Not connected'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-ink-secondary leading-relaxed">
                Push reminders and extracted next steps directly onto your primary calendar.
              </p>

              {banners.gcal && (
                <p className="px-3 py-2 rounded-[6px] bg-accent-bg border border-accent-border text-[12.5px] text-accent">
                  {banners.gcal}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
              {googleCalendarConnection.connected ? (
                <button
                  type="button"
                  onClick={disconnectGoogleCalendar}
                  className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-[6px] text-[12px] font-medium text-ink-muted hover:text-danger hover:bg-danger-bg cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Disconnect</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startGoogleCalendarOAuth}
                  className="h-8 px-3.5 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  Connect
                </button>
              )}
            </div>
          </article>
        </div>
      </section>

      {/* Bottom Data Portability Row */}
      <section className="rounded-[10px] bg-surface border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">Data portability</h2>
          <p className="text-[13px] text-ink-muted mt-0.5">
            Download your{' '}
            <span className="sekh-tabular text-ink">{logs.length}</span>{' '}
            {logs.length === 1 ? 'entry' : 'entries'} anytime in open Markdown or JSON format.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportWord}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-[13px] font-medium text-ink transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span>Word (.doc)</span>
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-[13px] font-medium text-ink transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span>Markdown</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer disabled:opacity-40"
          >
            <span>JSON backup</span>
          </button>
        </div>
      </section>

      {exportNotice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-[8px] bg-accent-bg border border-accent-border text-[13px] text-accent font-medium"
        >
          {exportNotice}
        </div>
      )}

      <footer className="pt-4 border-t border-line-subtle flex flex-wrap items-center justify-between gap-3 text-[12px] text-ink-muted">
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-ink underline transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-ink underline transition-colors">
            Terms of Service
          </Link>
        </div>
        <a href="mailto:usesekh.app@gmail.com" className="hover:text-ink transition-colors">
          usesekh.app@gmail.com
        </a>
      </footer>
    </div>
  );
}
