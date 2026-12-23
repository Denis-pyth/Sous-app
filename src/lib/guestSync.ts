import type { WorkLogDTO } from '../features/journal/types';
import type { Reminder } from '../types/reminder';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const JOURNAL_STORAGE_KEY = 'sous_work_journal_entries';
export const REMINDERS_STORAGE_KEY = 'sous_local_reminders';
export const GUEST_ACTIVE_MS_KEY = 'sekh_guest_active_ms';
export const GUEST_LAST_NUDGE_ACTIVE_MS_KEY = 'sekh_guest_last_nudge_active_ms';
export const LEGACY_GUEST_FIRST_SEEN_KEY = 'sekh_guest_first_seen_at';
export const LEGACY_GUEST_LAST_NUDGE_KEY = 'sekh_guest_last_nudge_at';
export const DATA_SYNCED_EVENT = 'sekh:data-synced';
export const LOCAL_COUNTS_EVENT = 'sekh:counts-updated';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reminderDedupeKey(item: {
  title: string;
  due_date?: string | null;
  is_completed?: boolean;
}): string {
  return `${item.title.trim().toLowerCase()}|${item.due_date || ''}|${item.is_completed ? '1' : '0'}`;
}

/**
 * Deduplicates reminders by (normalized title, due_date, is_completed).
 * Prefers server-synced UUID records over temporary local IDs and preserves
 * `is_important: true` if either duplicate was starred.
 */
export function dedupeReminders(items: Reminder[]): Reminder[] {
  const indexByKey = new Map<string, number>();
  const result: Reminder[] = [];

  for (const item of items) {
    if (!item || typeof item.title !== 'string') continue;
    const key = reminderDedupeKey(item);
    const existingIdx = indexByKey.get(key);

    if (existingIdx === undefined) {
      indexByKey.set(key, result.length);
      result.push(item);
      continue;
    }

    const existing = result[existingIdx];
    const existingIsUuid = UUID_REGEX.test(existing.id);
    const candidateIsUuid = UUID_REGEX.test(item.id);
    const keepCandidate = !existingIsUuid && candidateIsUuid;

    const preferred = keepCandidate ? item : existing;
    const secondary = keepCandidate ? existing : item;

    result[existingIdx] = {
      ...preferred,
      is_important: Boolean(preferred.is_important || secondary.is_important),
    };
  }

  return result;
}

const syncedUsers = new Set<string>();
const inFlightUsers = new Map<string, Promise<void>>();

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function clearGuestTimers(): void {
  try {
    localStorage.removeItem(GUEST_ACTIVE_MS_KEY);
    localStorage.removeItem(GUEST_LAST_NUDGE_ACTIVE_MS_KEY);
    localStorage.removeItem(LEGACY_GUEST_FIRST_SEEN_KEY);
    localStorage.removeItem(LEGACY_GUEST_LAST_NUDGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Removes server-synced (UUID) records from localStorage on sign-out so shared
 * devices do not expose a previous user's synced workspace data.
 */
export function clearSyncedLocalData(): void {
  const logs = readJsonArray<WorkLogDTO>(JOURNAL_STORAGE_KEY);
  writeJsonArray(
    JOURNAL_STORAGE_KEY,
    logs.filter((l) => !UUID_REGEX.test(l.id))
  );

  const reminders = readJsonArray<Reminder>(REMINDERS_STORAGE_KEY);
  writeJsonArray(
    REMINDERS_STORAGE_KEY,
    reminders.filter((r) => !UUID_REGEX.test(r.id))
  );
}

/**
 * Migrates any unsynced guest localStorage entries into the authenticated user's
 * PostgreSQL workspace. Guarded per userId to prevent duplicate POSTs under StrictMode.
 */
export function syncGuestDataToAccount(userId: string): Promise<void> {
  if (!userId || syncedUsers.has(userId)) {
    return Promise.resolve();
  }
  const existing = inFlightUsers.get(userId);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    try {
      // 1. Migrate unsynced work logs
      const localLogs = readJsonArray<WorkLogDTO>(JOURNAL_STORAGE_KEY);
      const unsyncedLogs = localLogs.filter(
        (l) => l && typeof l.id === 'string' && !UUID_REGEX.test(l.id) && !l.id.startsWith('seed-log-')
      );

      if (unsyncedLogs.length > 0) {
        const replacements = new Map<string, WorkLogDTO>();
        for (const entry of unsyncedLogs) {
          try {
            const res = await fetch(`${API_BASE_URL}/api/work-logs`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                logDate: entry.logDate,
                rawText: entry.rawText,
                statusUpdate: entry.statusUpdate,
                accomplishments: entry.accomplishments || [],
                blockers: entry.blockers || [],
                nextSteps: entry.nextSteps || [],
                source: entry.source === 'voice' ? 'voice' : 'text',
                isCompiled: entry.isCompiled ?? true,
              }),
            });
            if (res.ok) {
              const saved = (await res.json()) as WorkLogDTO;
              replacements.set(entry.id, saved);
            }
          } catch {
            // Leave unsynced entry intact in localStorage for retry later
          }
        }

        if (replacements.size > 0) {
          const currentLogs = readJsonArray<WorkLogDTO>(JOURNAL_STORAGE_KEY);
          const merged = currentLogs.map((item) => replacements.get(item.id) || item);
          writeJsonArray(JOURNAL_STORAGE_KEY, merged);
        }
      }

      // 2. Batch-migrate unsynced reminders (deduplicated first)
      const dedupedLocal = dedupeReminders(readJsonArray<Reminder>(REMINDERS_STORAGE_KEY));
      writeJsonArray(REMINDERS_STORAGE_KEY, dedupedLocal);
      const unsyncedReminders = dedupedLocal.filter(
        (r) => r && typeof r.id === 'string' && !UUID_REGEX.test(r.id)
      );

      if (unsyncedReminders.length > 0) {
        try {
          const res = await fetch(`${API_BASE_URL}/api/reminders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              items: unsyncedReminders.map((r) => ({
                title: r.title,
                notes: r.notes ?? null,
                dueDate: r.due_date || null,
                dueTime: r.due_time || null,
                isImportant: Boolean(r.is_important),
                source: r.source === 'work_capture' ? 'work_capture' : 'manual',
              })),
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              reminders?: Array<{
                id: string;
                userId: string;
                title: string;
              }>;
            };
            if (Array.isArray(data.reminders)) {
              const savedByIndex = data.reminders;
              const replacementMap = new Map<string, { id: string; userId: string }>();
              unsyncedReminders.forEach((orig, idx) => {
                const match = savedByIndex[idx];
                if (match && match.id) {
                  replacementMap.set(orig.id, { id: match.id, userId: match.userId });
                }
              });
              if (replacementMap.size > 0) {
                const currentReminders = readJsonArray<Reminder>(REMINDERS_STORAGE_KEY);
                const mergedReminders = currentReminders.map((item) => {
                  const match = replacementMap.get(item.id);
                  return match ? { ...item, id: match.id, user_id: match.userId } : item;
                });
                writeJsonArray(REMINDERS_STORAGE_KEY, mergedReminders);
              }
            }
          }
        } catch {
          // Leave unsynced reminders intact for retry later
        }
      }

      clearGuestTimers();
      syncedUsers.add(userId);
      window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
    } finally {
      inFlightUsers.delete(userId);
    }
  })();

  inFlightUsers.set(userId, task);
  return task;
}

export function resetGuestSyncCache(): void {
  syncedUsers.clear();
  inFlightUsers.clear();
}
