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
}

const DEFAULT_CONFIG: IntegrationConfig = {
  notionApiKey: '',
  notionDatabaseId: '',
  jiraDomain: '',
  jiraEmail: '',
  jiraApiToken: '',
  jiraProjectKey: '',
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
  }>({
    notionConfigured: false,
    jiraConfigured: false,
  });

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/integrations/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setServerStatus(data);
      })
      .catch(() => {
        // server offline, rely on local config
      });
  }, []);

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

  return {
    config,
    saveConfig,
    serverStatus,
    isNotionReady,
    isJiraReady,
  };
}
