import { useState, useEffect, useCallback, useMemo } from 'react';
import type { WorkLogDTO, GroupedWorkLogs, JournalDateGroup } from './types';

const STORAGE_KEY = 'sous_work_journal_entries';

// High-craft starter seeds representing modern builders, operators, and working professionals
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
    blockers: [
      'Pending municipal permits from city planning division',
    ],
    nextSteps: [
      { title: 'Obtain municipal permit certification for Phase 2' },
      { title: 'Distribute revised contractor schedule to field crew' },
    ],
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'seed-log-earlier',
    userId: 'guest-user',
    logDate: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0],
    rawText: 'Prepared defense arguments and evidence dossier for client arbitration. Finalized terms of settlement with opposing counsel. Updated firm partners on case timeline.',
    statusUpdate: '### Daily Work Summary\n\n**Key Accomplishments:**\n- Drafted comprehensive arbitration brief and indexed 45 evidentiary exhibits.\n- Negotiated core settlement clauses with opposing counsel, protecting client liabilities.\n- Briefed executive partners on settlement risk analysis and projected timeline.\n\n**Blockers:**\n- None. Case documents finalized ahead of filing deadline.\n\n**Next Steps:**\n- File formal arbitration petition with registrar.',
    accomplishments: [
      'Authored 45-page arbitration evidence dossier ahead of strict filing cutoff',
      'Secured favorable settlement terms protecting client from indemnification liabilities',
      'Delivered strategic briefing to senior partners on case valuation and risk outlook',
    ],
    blockers: [],
    nextSteps: [
      { title: 'File formal arbitration petition with registrar' },
    ],
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
];

export function useWorkJournal() {
  const [logs, setLogs] = useState<WorkLogDTO[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore parse error, fallback to seed
    }
    return DEFAULT_SEED_LOGS;
  });

  // Persist to localStorage whenever logs change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch (err) {
      console.error('Failed to save work logs to localStorage:', err);
    }
  }, [logs]);

  // Add a new work log entry
  const addLog = useCallback(
    (entry: {
      rawText: string;
      statusUpdate: string;
      accomplishments?: string[];
      blockers?: string[];
      nextSteps?: { title: string; due_date?: string }[];
      logDate?: string;
    }) => {
      const now = new Date();
      const todayStr = entry.logDate || now.toISOString().split('T')[0];

      const newLog: WorkLogDTO = {
        id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        userId: 'current-user',
        logDate: todayStr,
        rawText: entry.rawText,
        statusUpdate: entry.statusUpdate,
        accomplishments: entry.accomplishments || [],
        blockers: entry.blockers || [],
        nextSteps: entry.nextSteps || [],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      setLogs((prev) => [newLog, ...prev]);
      return newLog;
    },
    []
  );

  // Delete a work log entry
  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((log) => log.id !== id));
  }, []);

  // Clear all logs
  const clearAllLogs = useCallback(() => {
    setLogs([]);
  }, []);

  // Reset to demo seeds
  const resetToSeeds = useCallback(() => {
    setLogs(DEFAULT_SEED_LOGS);
  }, []);

  // Summary statistics
  const stats = useMemo(() => {
    let totalWins = 0;
    let totalBlockers = 0;
    let totalNextSteps = 0;

    for (const log of logs) {
      totalWins += (log.accomplishments?.length || 0);
      totalBlockers += (log.blockers?.length || 0);
      totalNextSteps += (log.nextSteps?.length || 0);
    }

    return {
      totalEntries: logs.length,
      totalWins,
      totalBlockers,
      totalNextSteps,
    };
  }, [logs]);

  // Group logs by date
  const groupLogs = useCallback((filterText = ''): GroupedWorkLogs[] => {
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
  }, [logs]);

  // Automatically roll a completed reminder into that day's verified accomplishments
  const rollCompletedTaskIntoJournal = useCallback(
    (taskTitle: string, completionDate?: string) => {
      const targetDate = completionDate || new Date().toISOString().split('T')[0];
      const accomplishmentText = taskTitle.trim();
      if (!accomplishmentText) return;

      setLogs((prev) => {
        const existingIndex = prev.findIndex((log) => log.logDate === targetDate);

        if (existingIndex >= 0) {
          const existing = prev[existingIndex];
          // Avoid duplicate entry if already present
          if (existing.accomplishments.includes(accomplishmentText)) {
            return prev;
          }

          const updatedLog: WorkLogDTO = {
            ...existing,
            accomplishments: [accomplishmentText, ...existing.accomplishments],
            updatedAt: new Date().toISOString(),
          };

          const newLogs = [...prev];
          newLogs[existingIndex] = updatedLog;
          return newLogs;
        } else {
          // Create new work log for targetDate
          const now = new Date();
          const newLog: WorkLogDTO = {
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
          return [newLog, ...prev];
        }
      });
    },
    []
  );

  return {
    logs,
    addLog,
    deleteLog,
    clearAllLogs,
    resetToSeeds,
    stats,
    groupLogs,
    rollCompletedTaskIntoJournal,
  };
}
