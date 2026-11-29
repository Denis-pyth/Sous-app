import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useAutosaveDraft
 *
 * A resilient local-first hook that persists user input to localStorage with debouncing.
 * Protects users from losing their braindump during sudden browser closures, power drops,
 * or network dropouts.
 *
 * @param storageKey Unique key for the draft in localStorage (e.g. 'sous_work_capture_draft')
 * @param initialValue Initial text if no draft exists
 * @param debounceMs Delay in ms before writing to storage (defaults to 400ms)
 */
export function useAutosaveDraft(
  storageKey: string,
  initialValue: string = '',
  debounceMs: number = 400
) {
  // Initialize state from localStorage if available, fallback to initialValue
  const [value, setValue] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved !== null ? saved : initialValue;
    } catch (e) {
      console.warn(`[useAutosaveDraft] Failed to read from localStorage:`, e);
      return initialValue;
    }
  });

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('saved');
  const [hasRestoredDraft, setHasRestoredDraft] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return Boolean(saved && saved.trim().length > 0);
    } catch {
      return false;
    }
  });

  const timerRef = useRef<number | null>(null);

  // Debounced save to localStorage whenever value changes
  useEffect(() => {
    setSaveStatus('saving');

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = window.setTimeout(() => {
      try {
        if (value.trim().length === 0) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(storageKey, value);
        }
        setSaveStatus('saved');
      } catch (e) {
        console.warn(`[useAutosaveDraft] Failed to persist draft:`, e);
        setSaveStatus('idle');
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [value, storageKey, debounceMs]);

  // Method to clear the draft once processed and submitted
  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch (e) {
      console.warn(`[useAutosaveDraft] Failed to clear draft:`, e);
    }
    setValue('');
    setHasRestoredDraft(false);
    setSaveStatus('saved');
  }, [storageKey]);

  // Method to dismiss the "restored draft" banner
  const dismissRestoredNotice = useCallback(() => {
    setHasRestoredDraft(false);
  }, []);

  return {
    value,
    setValue,
    saveStatus,
    hasRestoredDraft,
    dismissRestoredNotice,
    clearDraft,
  };
}
