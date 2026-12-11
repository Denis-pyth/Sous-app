import { useState, useEffect, useCallback } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface SlackConnectionInfo {
  oauthConfigured: boolean;
  connected: boolean;
  teamName: string | null;
  channelId: string | null;
  channelName: string | null;
  dbOffline?: boolean;
}

export interface SlackChannelOption {
  id: string;
  name: string;
  isPrivate: boolean;
}

export interface NotionConnectionInfo {
  oauthConfigured: boolean;
  connected: boolean;
  workspaceName: string | null;
  databaseId: string | null;
  databaseName: string | null;
  dbOffline?: boolean;
}

export interface NotionDatabaseOption {
  id: string;
  title: string;
}

export interface JiraSiteOption {
  id: string;
  name: string;
  url: string;
}

export interface JiraProjectOption {
  key: string;
  name: string;
}

export interface JiraConnectionInfo {
  oauthConfigured: boolean;
  connected: boolean;
  cloudId: string | null;
  siteName: string | null;
  siteUrl: string | null;
  projectKey: string | null;
  projectName: string | null;
  sites: JiraSiteOption[];
  dbOffline?: boolean;
}

export interface GoogleCalendarConnectionInfo {
  oauthConfigured: boolean;
  connected: boolean;
  email: string | null;
  calendarId: string;
  dbOffline?: boolean;
}

export function useIntegrationConfig() {
  const [serverStatus, setServerStatus] = useState({
    notionConfigured: false,
    notionOAuthConfigured: false,
    jiraConfigured: false,
    jiraOAuthConfigured: false,
    slackConfigured: false,
    slackOAuthConfigured: false,
    googleCalendarOAuthConfigured: false,
  });

  const [slackConnection, setSlackConnection] = useState<SlackConnectionInfo>({
    oauthConfigured: false,
    connected: false,
    teamName: null,
    channelId: null,
    channelName: null,
  });

  const [notionConnection, setNotionConnection] = useState<NotionConnectionInfo>({
    oauthConfigured: false,
    connected: false,
    workspaceName: null,
    databaseId: null,
    databaseName: null,
  });

  const [jiraConnection, setJiraConnection] = useState<JiraConnectionInfo>({
    oauthConfigured: false,
    connected: false,
    cloudId: null,
    siteName: null,
    siteUrl: null,
    projectKey: null,
    projectName: null,
    sites: [],
  });

  const [googleCalendarConnection, setGoogleCalendarConnection] =
    useState<GoogleCalendarConnectionInfo>({
      oauthConfigured: false,
      connected: false,
      email: null,
      calendarId: 'primary',
    });

  const refreshSlackConnection = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/integrations/slack/connection`, {
        credentials: 'include',
      });
      if (res.ok) {
        setSlackConnection((await res.json()) as SlackConnectionInfo);
      }
    } catch {
      // server offline
    }
  }, []);

  const refreshNotionConnection = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/integrations/notion/connection`, {
        credentials: 'include',
      });
      if (res.ok) {
        setNotionConnection((await res.json()) as NotionConnectionInfo);
      }
    } catch {
      // server offline
    }
  }, []);

  const refreshJiraConnection = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/integrations/jira/connection`, {
        credentials: 'include',
      });
      if (res.ok) {
        setJiraConnection((await res.json()) as JiraConnectionInfo);
      }
    } catch {
      // server offline
    }
  }, []);

  const refreshGoogleCalendarConnection = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/integrations/google-calendar/connection`, {
        credentials: 'include',
      });
      if (res.ok) {
        setGoogleCalendarConnection((await res.json()) as GoogleCalendarConnectionInfo);
      }
    } catch {
      // server offline
    }
  }, []);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/integrations/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setServerStatus((prev) => ({ ...prev, ...data }));
      })
      .catch(() => {});

    refreshSlackConnection();
    refreshNotionConnection();
    refreshJiraConnection();
    refreshGoogleCalendarConnection();
  }, [
    refreshSlackConnection,
    refreshNotionConnection,
    refreshJiraConnection,
    refreshGoogleCalendarConnection,
  ]);

  // --- Slack actions ---
  const startSlackOAuth = useCallback(() => {
    window.location.href = `${API_BASE_URL}/api/integrations/slack/connect`;
  }, []);

  const fetchSlackChannels = useCallback(async (): Promise<SlackChannelOption[]> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/slack/channels`, {
      credentials: 'include',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { channels?: SlackChannelOption[] };
    return Array.isArray(data.channels) ? data.channels : [];
  }, []);

  const selectSlackChannel = useCallback(async (channelId: string, channelName: string) => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/slack/channel`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ channelId, channelName }),
    });
    if (res.ok) {
      const updated = await res.json();
      setSlackConnection((prev) => ({ ...prev, ...updated }));
    }
  }, []);

  const disconnectSlack = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/slack/disconnect`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setSlackConnection((prev) => ({
        ...prev,
        connected: false,
        teamName: null,
        channelId: null,
        channelName: null,
      }));
    }
  }, []);

  // --- Notion actions ---
  const startNotionOAuth = useCallback(() => {
    window.location.href = `${API_BASE_URL}/api/integrations/notion/connect`;
  }, []);

  const fetchNotionDatabases = useCallback(async (): Promise<NotionDatabaseOption[]> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/notion/databases`, {
      credentials: 'include',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { databases?: NotionDatabaseOption[] };
    return Array.isArray(data.databases) ? data.databases : [];
  }, []);

  const selectNotionDatabase = useCallback(async (databaseId: string, databaseName: string) => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/notion/database`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ databaseId, databaseName }),
    });
    if (res.ok) {
      const updated = await res.json();
      setNotionConnection((prev) => ({ ...prev, ...updated }));
    }
  }, []);

  const disconnectNotion = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/notion/disconnect`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setNotionConnection((prev) => ({
        ...prev,
        connected: false,
        workspaceName: null,
        databaseId: null,
        databaseName: null,
      }));
    }
  }, []);

  // --- Jira Cloud actions ---
  const startJiraOAuth = useCallback(() => {
    window.location.href = `${API_BASE_URL}/api/integrations/jira/connect`;
  }, []);

  const fetchJiraProjects = useCallback(async (cloudId?: string): Promise<JiraProjectOption[]> => {
    const qs = cloudId ? `?cloudId=${encodeURIComponent(cloudId)}` : '';
    const res = await fetch(`${API_BASE_URL}/api/integrations/jira/projects${qs}`, {
      credentials: 'include',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { projects?: JiraProjectOption[] };
    return Array.isArray(data.projects) ? data.projects : [];
  }, []);

  const selectJiraTarget = useCallback(
    async (updates: {
      cloudId?: string;
      siteName?: string;
      siteUrl?: string;
      projectKey?: string;
      projectName?: string;
    }) => {
      const res = await fetch(`${API_BASE_URL}/api/integrations/jira/project`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const updated = await res.json();
        setJiraConnection((prev) => ({ ...prev, ...updated }));
      }
    },
    []
  );

  const disconnectJira = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/jira/disconnect`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setJiraConnection((prev) => ({
        ...prev,
        connected: false,
        cloudId: null,
        siteName: null,
        siteUrl: null,
        projectKey: null,
        projectName: null,
        sites: [],
      }));
    }
  }, []);

  // --- Google Calendar actions ---
  const startGoogleCalendarOAuth = useCallback(() => {
    window.location.href = `${API_BASE_URL}/api/integrations/google-calendar/connect`;
  }, []);

  const disconnectGoogleCalendar = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/google-calendar/disconnect`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setGoogleCalendarConnection((prev) => ({
        ...prev,
        connected: false,
        email: null,
      }));
    }
  }, []);

  return {
    serverStatus,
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
    isSlackReady: slackConnection.connected || serverStatus.slackConfigured,
    isNotionReady: notionConnection.connected || serverStatus.notionConfigured,
    isJiraReady: jiraConnection.connected || serverStatus.jiraConfigured,
    isGoogleCalendarReady: googleCalendarConnection.connected,
  };
}
