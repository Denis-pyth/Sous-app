import { useState, useEffect, useCallback } from 'react';

const CONFIG_STORAGE_KEY = 'logit_integration_config';
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface IntegrationConfig {
  notionApiKey: string;
  notionDatabaseId: string;
  jiraDomain: string;
  jiraEmail: string;
  jiraApiToken: string;
  jiraProjectKey: string;
  slackWebhookUrl: string;
}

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

const DEFAULT_CONFIG: IntegrationConfig = {
  notionApiKey: '',
  notionDatabaseId: '',
  jiraDomain: '',
  jiraEmail: '',
  jiraApiToken: '',
  jiraProjectKey: '',
  slackWebhookUrl: '',
};

export function useIntegrationConfig() {
  const [config, setConfig] = useState<IntegrationConfig>(() => {
    try {
      const stored = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_CONFIG, ...JSON.parse(stored) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_CONFIG;
  });

  const [serverStatus, setServerStatus] = useState<{
    notionConfigured: boolean;
    jiraConfigured: boolean;
    slackConfigured: boolean;
    slackOAuthConfigured: boolean;
  }>({
    notionConfigured: false,
    jiraConfigured: false,
    slackConfigured: false,
    slackOAuthConfigured: false,
  });

  const [slackConnection, setSlackConnection] = useState<SlackConnectionInfo>({
    oauthConfigured: false,
    connected: false,
    teamName: null,
    channelId: null,
    channelName: null,
  });

  const refreshSlackConnection = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/integrations/slack/connection`, {
        credentials: 'include',
      });
      if (res.ok) {
        const data = (await res.json()) as SlackConnectionInfo;
        setSlackConnection(data);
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
      .catch(() => {
        // server offline, rely on local config
      });

    refreshSlackConnection();
  }, [refreshSlackConnection]);

  const saveConfig = useCallback((updates: Partial<IntegrationConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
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

  const startSlackOAuth = useCallback(() => {
    window.location.href = `${API_BASE_URL}/api/integrations/slack/connect`;
  }, []);

  const isNotionReady =
    Boolean(config.notionApiKey.trim() && config.notionDatabaseId.trim()) ||
    serverStatus.notionConfigured;

  const isJiraReady =
    Boolean(
      config.jiraDomain.trim() &&
        config.jiraEmail.trim() &&
        config.jiraApiToken.trim() &&
        config.jiraProjectKey.trim()
    ) || serverStatus.jiraConfigured;

  const isSlackReady =
    slackConnection.connected ||
    Boolean(config.slackWebhookUrl.trim()) ||
    serverStatus.slackConfigured;

  return {
    config,
    saveConfig,
    serverStatus,
    slackConnection,
    refreshSlackConnection,
    fetchSlackChannels,
    selectSlackChannel,
    disconnectSlack,
    startSlackOAuth,
    isNotionReady,
    isJiraReady,
    isSlackReady,
  };
}
