import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mic, SquarePen, Sparkles, BookOpen, RotateCcw } from 'lucide-react';
import { useAutosaveDraft } from '../hooks/useAutosaveDraft';
import { useCaptureMutation } from '../features/capture/hooks/useCaptureMutation';
import { useIntegrationDispatch } from '../features/capture/hooks/useIntegrationDispatch';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import {
  BraindumpEditor,
  type CaptureMode,
} from '../features/capture/components/BraindumpEditor';
import { StandupResultCard } from '../features/capture/components/StandupResultCard';
import { ExtractedTodoList } from '../features/capture/components/ExtractedTodoList';
import { DATA_SYNCED_EVENT } from '../lib/guestSync';
import type { CaptureResult, TodoItem } from '../features/capture/types';
import type { StandupFormat } from '../types/contracts';

const FORMAT_STORAGE_KEY = 'logit_standup_format';
const AUTO_COMPILE_VOICE_KEY = 'logit_auto_compile_voice';

export function Capture() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode: CaptureMode = searchParams.get('mode') === 'voice' ? 'voice' : 'write';
  const [mode, setMode] = useState<CaptureMode>(initialMode);
  const [entrySource, setEntrySource] = useState<'voice' | 'text'>(
    initialMode === 'voice' ? 'voice' : 'text'
  );
  const voiceTabRef = useRef<HTMLButtonElement>(null);
  const writeTabRef = useRef<HTMLButtonElement>(null);
  const autoCompileTriggeredRef = useRef(false);

  useEffect(() => {
    const param = searchParams.get('mode');
    if (param === 'voice' || param === 'write') {
      setMode(param);
    }
  }, [searchParams]);

  const handleModeChange = (next: CaptureMode) => {
    setMode(next);
    setSearchParams({ mode: next }, { replace: true });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: CaptureMode = mode === 'voice' ? 'write' : 'voice';
      handleModeChange(next);
      (next === 'voice' ? voiceTabRef : writeTabRef).current?.focus();
    }
  };

  const {
    value: rawText,
    setValue: setRawText,
    saveStatus,
    hasRestoredDraft,
    dismissRestoredNotice,
    clearDraft,
  } = useAutosaveDraft('sous_work_capture_draft');

  const [result, setResult] = useState<CaptureResult | null>(null);
  const [standupFormat, setStandupFormat] = useState<StandupFormat>(() => {
    try {
      const saved = localStorage.getItem(FORMAT_STORAGE_KEY) as StandupFormat | null;
      if (saved === 'concise_slack' || saved === 'detailed_manager' || saved === 'jira_comment') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'concise_slack';
  });

  const handleFormatChange = (fmt: StandupFormat) => {
    setStandupFormat(fmt);
    try {
      localStorage.setItem(FORMAT_STORAGE_KEY, fmt);
    } catch {
      // ignore
    }
  };

  const [autoCompileVoice, setAutoCompileVoice] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_COMPILE_VOICE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleAutoCompileVoiceChange = (enabled: boolean) => {
    setAutoCompileVoice(enabled);
    try {
      localStorage.setItem(AUTO_COMPILE_VOICE_KEY, String(enabled));
    } catch {
      // ignore
    }
  };

  const captureMutation = useCaptureMutation();
  const {
    notionStatus,
    jiraStatus,
    slackStatus,
    remindersStatus,
    calendarStatus,
    pushToNotion,
    pushToJira,
    pushToSlack,
    addTodosToReminders,
    pushTodosToCalendar,
    clearDispatchErrors,
    resetDispatchStatuses,
  } = useIntegrationDispatch();

  const { addLog, updateLog } = useWorkJournal();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const handleTextChange = (next: string) => {
    setRawText(next);
    if (mode === 'write') {
      setEntrySource('text');
    }
  };

  const handleVoiceCaptured = (transcript: string) => {
    setEntrySource('voice');
    const nextText = !rawText.trim() ? transcript : `${rawText.trimEnd()}\n${transcript}`;
    setRawText(nextText);
  };

  const handleSaveRaw = () => {
    const cleaned = rawText.trim();
    if (!cleaned) return;

    const extractedLines = cleaned
      .split(/\n+/)
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);

    const saved = addLog({
      rawText: cleaned,
      statusUpdate: cleaned,
      accomplishments: extractedLines.slice(0, 6),
      blockers: [],
      nextSteps: [],
      source: entrySource,
      isCompiled: false,
    });

    setLastLoggedId(saved.id);
    setSavedNotice('Note saved directly to your Work Journal.');
    clearDraft();
    window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
  };

  const handleProcess = (overrideText?: string) => {
    const textToProcess = typeof overrideText === 'string' ? overrideText : rawText;
    if (!textToProcess.trim()) return;

    setSavedNotice(null);
    resetDispatchStatuses();
    captureMutation.mutate(
      { rawText: textToProcess, format: standupFormat },
      {
        onSuccess: (data) => {
          setResult(data);
          const saved = addLog({
            rawText: textToProcess,
            statusUpdate: data.statusUpdate,
            accomplishments: data.accomplishments || [],
            blockers: data.blockers || [],
            nextSteps: data.todos || [],
            source: entrySource,
            isCompiled: true,
          });
          setLastLoggedId(saved.id);
          setSavedNotice('Standup compiled and preserved in your Work Journal.');
          window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
        },
      }
    );
  };

  // Support handoff from QuickVoiceSheet "Transcribe & Compile →"
  useEffect(() => {
    if (
      !autoCompileTriggeredRef.current &&
      searchParams.get('autocompile') === '1' &&
      rawText.trim()
    ) {
      autoCompileTriggeredRef.current = true;
      setEntrySource('voice');
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('autocompile');
      setSearchParams(nextParams, { replace: true });
      handleProcess(rawText);
    }
  }, [searchParams, rawText]);

  const handleStatusUpdateChange = (nextStatus: string) => {
    setResult((prev) => (prev ? { ...prev, statusUpdate: nextStatus } : prev));
    if (lastLoggedId) {
      updateLog(lastLoggedId, { statusUpdate: nextStatus });
    }
  };

  const handleClear = () => {
    clearDraft();
    setResult(null);
    setSavedNotice(null);
    setLastLoggedId(null);
    captureMutation.reset();
    resetDispatchStatuses();
    setEntrySource(mode === 'voice' ? 'voice' : 'text');
    setResetNonce((n) => n + 1);
  };

  const hasWorkspaceState = Boolean(
    rawText.trim() || result || savedNotice || captureMutation.isError
  );

  return (
    <div className="max-w-[1044px] mx-auto px-4 sm:px-8 py-6 lg:py-8 space-y-6">
      {/* Header Row: Capture title + Equal Voice / Write Segmented Toggle */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">
            Capture
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-0.5">
            Save raw notes straight to your Journal or compile a structured update.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {hasWorkspaceState && (
            <button
              type="button"
              onClick={handleClear}
              disabled={captureMutation.isPending}
              title="Clear draft, compiled update, and start fresh"
              className="h-10 px-3 inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <div
            role="tablist"
            aria-label="Capture method"
            onKeyDown={handleTabKeyDown}
            className="inline-grid grid-cols-2 p-0.5 rounded-[8px] bg-surface-2 border border-line shrink-0 flex-1 sm:flex-none"
          >
            <button
              ref={voiceTabRef}
              id="tab-voice"
              type="button"
              role="tab"
              aria-selected={mode === 'voice'}
              tabIndex={mode === 'voice' ? 0 : -1}
              onClick={() => handleModeChange('voice')}
              className={`h-9 px-4 inline-flex items-center justify-center gap-2 rounded-[6px] text-[13px] transition-colors duration-150 cursor-pointer ${
                mode === 'voice'
                  ? 'bg-surface text-ink font-semibold shadow-sm'
                  : 'text-ink-muted hover:text-ink font-medium'
              }`}
            >
              <Mic
                className={`w-3.5 h-3.5 ${mode === 'voice' ? 'text-accent' : ''}`}
                aria-hidden="true"
              />
              <span>Voice</span>
            </button>

            <button
              ref={writeTabRef}
              id="tab-write"
              type="button"
              role="tab"
              aria-selected={mode === 'write'}
              tabIndex={mode === 'write' ? 0 : -1}
              onClick={() => handleModeChange('write')}
              className={`h-9 px-4 inline-flex items-center justify-center gap-2 rounded-[6px] text-[13px] transition-colors duration-150 cursor-pointer ${
                mode === 'write'
                  ? 'bg-surface text-ink font-semibold shadow-sm'
                  : 'text-ink-muted hover:text-ink font-medium'
              }`}
            >
              <SquarePen
                className={`w-3.5 h-3.5 ${mode === 'write' ? 'text-accent' : ''}`}
                aria-hidden="true"
              />
              <span>Write</span>
            </button>
          </div>
        </div>
      </header>

      {/* Saved / Compiled Status Notice */}
      {savedNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[8px] bg-accent-bg border border-accent-border text-[13px]"
        >
          <div className="flex items-center gap-2 text-accent font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 font-medium text-ink-secondary hover:text-ink hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New entry</span>
            </button>
            <Link
              to="/journal"
              className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Journal →</span>
            </Link>
          </div>
        </div>
      )}

      {/* 54% Left / 46% Right Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0">
          <BraindumpEditor
            mode={mode}
            onModeChange={handleModeChange}
            value={rawText}
            onChange={handleTextChange}
            onVoiceCaptured={handleVoiceCaptured}
            format={standupFormat}
            onFormatChange={handleFormatChange}
            autoCompileVoice={autoCompileVoice}
            onAutoCompileVoiceChange={handleAutoCompileVoiceChange}
            onSaveRaw={handleSaveRaw}
            onProcess={handleProcess}
            onClear={handleClear}
            isProcessing={captureMutation.isPending}
            saveStatus={saveStatus}
            hasRestoredDraft={hasRestoredDraft}
            onDismissRestored={dismissRestoredNotice}
            error={captureMutation.error?.message}
            errorRequiresAuth={Boolean(captureMutation.error?.requiresAuth)}
            onDismissError={() => captureMutation.reset()}
            resetNonce={resetNonce}
          />
        </div>

        {/* Right Output Column */}
        <aside className="lg:col-span-5 min-w-0 space-y-5 lg:sticky lg:top-6">
          {result ? (
            <>
              <StandupResultCard
                statusUpdate={result.statusUpdate}
                onStatusUpdateChange={handleStatusUpdateChange}
                onPushToSlack={() => pushToSlack('Daily Standup', result.statusUpdate)}
                onPushToNotion={() => pushToNotion('Daily Work Log', result.statusUpdate)}
                onPushToJira={() => pushToJira('Daily Work Log', result.statusUpdate)}
                isPushingSlack={slackStatus.loading}
                isSlackDone={slackStatus.done}
                slackError={slackStatus.error}
                isPushingNotion={notionStatus.loading}
                isNotionDone={notionStatus.done}
                notionError={notionStatus.error}
                notionUrl={notionStatus.url}
                isPushingJira={jiraStatus.loading}
                isJiraDone={jiraStatus.done}
                jiraError={jiraStatus.error}
                jiraUrl={jiraStatus.url}
                jiraIssueKey={jiraStatus.issueKey}
                onDismissErrors={clearDispatchErrors}
              />

              {result.todos.length > 0 && (
                <ExtractedTodoList
                  key={lastLoggedId ?? 'extracted-todos'}
                  todos={result.todos}
                  onAddSelectedToReminders={(selected: TodoItem[]) => addTodosToReminders(selected)}
                  onPushSelectedToCalendar={(selected: TodoItem[]) => pushTodosToCalendar(selected)}
                  isAdding={remindersStatus.loading}
                  isDone={remindersStatus.done}
                  error={remindersStatus.error}
                  isPushingCalendar={calendarStatus.loading}
                  isCalendarDone={calendarStatus.done}
                  calendarError={calendarStatus.error}
                  onDismissErrors={clearDispatchErrors}
                />
              )}
            </>
          ) : (
            <div className="rounded-[10px] border border-dashed border-line bg-surface/50 p-6 space-y-3">
              <div className="w-8 h-8 rounded-[8px] bg-surface-2 border border-line flex items-center justify-center text-ink-muted">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-[14px] font-semibold text-ink">Compiled update</h2>
                <p className="text-[13px] text-ink-secondary leading-relaxed">
                  Record or write your notes on the left, then click{' '}
                  <strong className="font-medium text-ink">Compile standup</strong> to generate a structured summary, workspace dispatches, and extracted next steps.
                </p>
              </div>
              <p className="text-[12px] text-ink-muted pt-1 border-t border-line-subtle">
                Prefer to skip compilation? Saving a raw note preserves it in your Journal with zero AI usage.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
