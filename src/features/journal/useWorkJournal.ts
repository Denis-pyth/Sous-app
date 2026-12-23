import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../hooks/useAuth';
import {
  DATA_SYNCED_EVENT,
  LOCAL_COUNTS_EVENT,
  JOURNAL_STORAGE_KEY,
  UUID_REGEX,
} from '../../lib/guestSync';
import type { WorkLogDTO, GroupedWorkLogs, JournalDateGroup } from './types';

const STORAGE_KEY = JOURNAL_STORAGE_KEY;
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export type SyncStatus = 'local' | 'syncing' | 'synced';

export interface WorkLogUpdates {
  rawText?: string;
  statusUpdate?: string;
  accomplishments?: string[];
  blockers?: string[];
  nextSteps?: { title: string; due_date?: string }[];
  source?: 'voice' | 'text';
  isCompiled?: boolean;
}

// Optional sample seeds — only loaded if the user explicitly clicks "Load Sample Evidence"
const DEFAULT_SEED_LOGS: WorkLogDTO[] = [
  {
    id: 'seed-log-today',
    userId: 'guest-user',
    logDate: new Date().toISOString().split('T')[0],
    rawText: 'Resolved cross-department logistics delay with regional freight partners. Audited and signed off on 12 vendor compliance contracts. Conducted weekly operations review with team.',
    statusUpdate: '### Daily Work Summary\n\n**Key Accomplishments:**\n- Resolved supply chain bottleneck with freight partners, unblocking shipments ahead of schedule.\n- Audited and executed 12 vendor service agreements to ensure full regulatory compliance.\n- Facilitated cross-functional alignment session with operations and finance leads.\n\n**Blockers:**\n- None. All scheduled milestones met for the day.\n\n**Next Steps:**\n- Review final revised inventory audits with site managers tomorrow morning.\n- Follow up on client approval for commercial lease agreement terms.',
    accomplishments: [
      'Resolved regional supply chain bottleneck, unblocking pending freight shipments',
      'Audited and authorized 12 critical vendor agreements for regulatory compliance',
      'Conducted executive operations review, aligning resource allocation across teams',
    ],
    blockers: [],
    nextSteps: [
      { title: 'Review final revised inventory audits with site managers' },
      { title: 'Follow up on client approval for commercial agreement terms' },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'seed-log-yesterday',
    userId: 'guest-user',
    logDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    rawText: 'Completed comprehensive on-site facility inspection and safety sign-off. Coordinated with structural engineers to resolve HVAC drainage issue. Documented site incident log.',
    statusUpdate: '### Daily Work Summary\n\n**Key Accomplishments:**\n- Conducted full on-site quality and safety walkthrough; passed all regulatory criteria.\n- Collaborated with engineering specialists to troubleshoot and resolve facility drainage problem.\n- Compiled and submitted weekly incident and compliance log to regional stakeholders.\n\n**Blockers:**\n- Awaiting revised schematics from the municipal planning office.\n\n**Next Steps:**\n- Obtain municipal permit certification for Phase 2 implementation.',
    accomplishments: [
      'Completed comprehensive on-site facility inspection and passed all regulatory standards',
      'Diagnosed and resolved facility infrastructure bottleneck with engineering team',
      'Submitted verified safety and operational log to district oversight board',
    ],
    blockers: ['Pending municipal permits from city planning division'],
    nextSteps: [
      { title: 'Obtain municipal permit certification for Phase 2' },
      { title: 'Distribute revised contractor schedule to field crew' },
    ],
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

export function useWorkJournal() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [logs, setLogs] = useState<WorkLogDTO[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore parse error
    }
    return [];
  });

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');

  // Persist to localStorage whenever logs change and refresh sidebar counts
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
      window.dispatchEvent(new CustomEvent(LOCAL_COUNTS_EVENT));
    } catch (err) {
      console.error('Failed to save work logs to localStorage:', err);
    }
  }, [logs]);

  // Hydrate from PostgreSQL backend only when signed in
  const hydrateFromServer = useCallback(async () => {
    if (authLoading || !isAuthenticated) {
      setSyncStatus('local');
      return;
    }
    setSyncStatus('syncing');
    try {
      const res = await fetch(`${API_BASE_URL}/api/work-logs`, {
        credentials: 'include',
      });
      if (!res.ok) {
        setSyncStatus('local');
        return;
      }
      const data = (await res.json()) as { logs?: WorkLogDTO[] };
      if (!Array.isArray(data.logs)) return;

      setLogs((localLogs) => {
        const serverLogs = data.logs!;
        const serverIds = new Set(serverLogs.map((l) => l.id));
        const unsyncedLocal = localLogs.filter(
          (l) => !UUID_REGEX.test(l.id) && !serverIds.has(l.id)
        );
        const merged = [...unsyncedLocal, ...serverLogs];
        merged.sort(
          (a, b) =>
            (b.logDate || '').localeCompare(a.logDate || '') ||
            b.createdAt.localeCompare(a.createdAt)
        );
        return merged;
      });
      setSyncStatus('synced');
    } catch {
      setSyncStatus('local');
    }
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setSyncStatus('local');
      // Refresh state from localStorage in case user signed out
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        const parsed = stored ? JSON.parse(stored) : [];
        if (Array.isArray(parsed)) {
          setLogs(parsed);
        }
      } catch {
        // ignore
      }
      return;
    }

    void hydrateFromServer();

    const onSynced = () => {
      void hydrateFromServer();
    };
    window.addEventListener(DATA_SYNCED_EVENT, onSynced);
    return () => {
      window.removeEventListener(DATA_SYNCED_EVENT, onSynced);
    };
  }, [authLoading, isAuthenticated, hydrateFromServer]);

  // Add a new work log entry (optimistic local + background DB sync)
  const addLog = useCallback(
    (entry: {
      rawText: string;
      statusUpdate: string;
      accomplishments?: string[];
      blockers?: string[];
      nextSteps?: { title: string; due_date?: string }[];
      logDate?: string;
      source?: 'voice' | 'text';
      isCompiled?: boolean;
    }) => {
      const now = new Date();
      const todayStr = entry.logDate || now.toISOString().split('T')[0];
      const tempId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

      const newLog: WorkLogDTO = {
        id: tempId,
        userId: 'current-user',
        logDate: todayStr,
        rawText: entry.rawText,
        statusUpdate: entry.statusUpdate,
        accomplishments: entry.accomplishments || [],
        blockers: entry.blockers || [],
        nextSteps: entry.nextSteps || [],
        source: entry.source || 'text',
        isCompiled: entry.isCompiled ?? true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      setLogs((prev) => [newLog, ...prev]);

      // Background sync to PostgreSQL only when authenticated
      if (isAuthenticated) {
        fetch(`${API_BASE_URL}/api/work-logs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            logDate: todayStr,
            rawText: entry.rawText,
            statusUpdate: entry.statusUpdate,
            accomplishments: entry.accomplishments || [],
            blockers: entry.blockers || [],
            nextSteps: entry.nextSteps || [],
            source: newLog.source,
            isCompiled: newLog.isCompiled,
          }),
        })
          .then(async (res) => {
            if (!res.ok) return;
            const saved = (await res.json()) as WorkLogDTO;
            setLogs((prev) =>
              prev.map((l) =>
                l.id === tempId
                  ? { ...saved, source: newLog.source, isCompiled: newLog.isCompiled }
                  : l
              )
            );
            setSyncStatus('synced');
          })
          .catch(() => {
            // Offline / DB not running — localStorage copy is preserved
          });
      }

      return newLog;
    },
    [isAuthenticated]
  );

  // Edit an existing work log entry (optimistic local + background DB sync)
  const updateLog = useCallback((id: string, updates: WorkLogUpdates) => {
    const updatedAt = new Date().toISOString();
    setLogs((prev) =>
      prev.map((log) =>
        log.id === id
          ? {
              ...log,
              ...updates,
              updatedAt,
            }
          : log
      )
    );

    if (isAuthenticated && UUID_REGEX.test(id)) {
      fetch(`${API_BASE_URL}/api/work-logs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updates),
      })
        .then((res) => {
          if (res.ok) setSyncStatus('synced');
        })
        .catch(() => {
          // offline resilient
        });
    }
  }, [isAuthenticated]);

  // Delete a work log entry
  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((log) => log.id !== id));

    if (isAuthenticated && UUID_REGEX.test(id)) {
      fetch(`${API_BASE_URL}/api/work-logs/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      }).catch(() => {
        // offline resilient
      });
    }
  }, [isAuthenticated]);

  // Import logs from a JSON backup (deduplicating by id)
  const importLogs = useCallback((incoming: WorkLogDTO[]): number => {
    const valid = incoming.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.logDate === 'string' &&
        typeof item.statusUpdate === 'string'
    );
    if (valid.length === 0) return 0;

    setLogs((prev) => {
      const existingIds = new Set(prev.map((l) => l.id));
      const fresh = valid.filter((item) => !existingIds.has(item.id));
      const merged = [...fresh, ...prev];
      merged.sort((a, b) => (b.logDate || '').localeCompare(a.logDate || '') || b.createdAt.localeCompare(a.createdAt));
      return merged;
    });
    return valid.length;
  }, []);

  // Clear all logs
  const clearAllLogs = useCallback(() => {
    setLogs([]);
  }, []);

  // Load optional sample demo seeds
  const resetToSeeds = useCallback(() => {
    setLogs(DEFAULT_SEED_LOGS);
  }, []);

  // Summary statistics
  const stats = useMemo(() => {
    let totalWins = 0;
    let totalBlockers = 0;
    let totalNextSteps = 0;

    for (const log of logs) {
      totalWins += log.accomplishments?.length || 0;
      totalBlockers += log.blockers?.length || 0;
      totalNextSteps += log.nextSteps?.length || 0;
    }

    return {
      totalEntries: logs.length,
      totalWins,
      totalBlockers,
      totalNextSteps,
    };
  }, [logs]);

  // Group logs by date
  const groupLogs = useCallback(
    (filterText = ''): GroupedWorkLogs[] => {
      const todayStr = new Date().toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

      const searchLower = filterText.trim().toLowerCase();

      const filtered = logs.filter((log) => {
        if (!searchLower) return true;
        return (
          log.statusUpdate.toLowerCase().includes(searchLower) ||
          log.rawText.toLowerCase().includes(searchLower) ||
          log.accomplishments.some((a) => a.toLowerCase().includes(searchLower)) ||
          log.blockers.some((b) => b.toLowerCase().includes(searchLower)) ||
          log.nextSteps.some((n) => n.title.toLowerCase().includes(searchLower))
        );
      });

      const groups: Record<JournalDateGroup, WorkLogDTO[]> = {
        Today: [],
        Yesterday: [],
        'This Week': [],
        Earlier: [],
      };

      for (const log of filtered) {
        const date = log.logDate;
        if (date === todayStr) {
          groups.Today.push(log);
        } else if (date === yesterday) {
          groups.Yesterday.push(log);
        } else if (date >= sevenDaysAgo) {
          groups['This Week'].push(log);
        } else {
          groups.Earlier.push(log);
        }
      }

      const result: GroupedWorkLogs[] = [];
      if (groups.Today.length > 0) result.push({ group: 'Today', logs: groups.Today });
      if (groups.Yesterday.length > 0) result.push({ group: 'Yesterday', logs: groups.Yesterday });
      if (groups['This Week'].length > 0) result.push({ group: 'This Week', logs: groups['This Week'] });
      if (groups.Earlier.length > 0) result.push({ group: 'Earlier', logs: groups.Earlier });

      return result;
    },
    [logs]
  );

  // Automatically roll a completed reminder into that day's verified accomplishments
  const rollCompletedTaskIntoJournal = useCallback(
    (taskTitle: string, completionDate?: string) => {
      const targetDate = completionDate || new Date().toISOString().split('T')[0];
      const accomplishmentText = taskTitle.trim();
      if (!accomplishmentText) return;

      let updatedExisting: WorkLogDTO | null = null;
      let createdNew: WorkLogDTO | null = null;

      setLogs((prev) => {
        const existingIndex = prev.findIndex((log) => log.logDate === targetDate);

        if (existingIndex >= 0) {
          const existing = prev[existingIndex];
          if (existing.accomplishments.includes(accomplishmentText)) {
            return prev;
          }

          updatedExisting = {
            ...existing,
            accomplishments: [accomplishmentText, ...existing.accomplishments],
            updatedAt: new Date().toISOString(),
          };

          const newLogs = [...prev];
          newLogs[existingIndex] = updatedExisting;
          return newLogs;
        } else {
          const now = new Date();
          createdNew = {
            id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            userId: 'current-user',
            logDate: targetDate,
            rawText: `Completed task: ${accomplishmentText}`,
            statusUpdate: `### Daily Work Summary\n\n**Accomplishments:**\n- ${accomplishmentText}\n\n**Next Steps:**\n- Continue scheduled deliverables.`,
            accomplishments: [accomplishmentText],
            blockers: [],
            nextSteps: [],
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          };
          return [createdNew, ...prev];
        }
      });

      // Background sync rolled-in update only when authenticated
      if (isAuthenticated && updatedExisting && UUID_REGEX.test((updatedExisting as WorkLogDTO).id)) {
        const target = updatedExisting as WorkLogDTO;
        fetch(`${API_BASE_URL}/api/work-logs/${target.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ accomplishments: target.accomplishments }),
        }).catch(() => {});
      } else if (isAuthenticated && createdNew) {
        const target = createdNew as WorkLogDTO;
        fetch(`${API_BASE_URL}/api/work-logs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            logDate: target.logDate,
            rawText: target.rawText,
            statusUpdate: target.statusUpdate,
            accomplishments: target.accomplishments,
            blockers: target.blockers,
            nextSteps: target.nextSteps,
          }),
        })
          .then(async (res) => {
            if (!res.ok) return;
            const saved = (await res.json()) as WorkLogDTO;
            setLogs((prev) => prev.map((l) => (l.id === target.id ? saved : l)));
          })
          .catch(() => {});
      }
    },
    [isAuthenticated]
  );

  return {
    logs,
    syncStatus,
    addLog,
    updateLog,
    deleteLog,
    importLogs,
    clearAllLogs,
    resetToSeeds,
    stats,
    groupLogs,
    rollCompletedTaskIntoJournal,
  };
}
