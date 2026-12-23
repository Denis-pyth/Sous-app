import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2 } from 'lucide-react';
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
  } = useIntegrationDispatch();

  const { addLog, updateLog } = useWorkJournal();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);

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

  // Independent save without forcing AI compilation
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
  };

  const handleProcess = (overrideText?: string) => {
    const textToProcess = typeof overrideText === 'string' ? overrideText : rawText;
    if (!textToProcess.trim()) return;

    setSavedNotice(null);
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
        },
      }
    );
  };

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
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <header className="space-y-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <div>
          <h1 className="font-heading text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] text-foreground">
            Capture your work
          </h1>
          <p className="text-[15px] text-foreground-muted mt-1">
            Record a voice note or write freely — save directly to your journal or compile a structured update.
          </p>
        </div>
      </header>

      {/* Saved / Compiled Banner */}
      {savedNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-success-subtle border border-primary-border text-[13px]"
        >
          <div className="flex items-center gap-2 text-success font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
          <Link
            to="/journal"
            className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Journal →</span>
          </Link>
        </div>
      )}

      {/* Dual Voice & Write Studio */}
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
      />

      {/* Generated Standup & Extracted Next Steps */}
      {result && (
        <div className="space-y-5 pt-2">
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
          />

          {result.todos.length > 0 && (
            <ExtractedTodoList
              todos={result.todos}
              onAddSelectedToReminders={(selected: TodoItem[]) => addTodosToReminders(selected)}
              onPushSelectedToCalendar={(selected: TodoItem[]) => pushTodosToCalendar(selected)}
              isAdding={remindersStatus.loading}
              isDone={remindersStatus.done}
              error={remindersStatus.error}
              isPushingCalendar={calendarStatus.loading}
              isCalendarDone={calendarStatus.done}
              calendarError={calendarStatus.error}
            />
          )}
        </div>
      )}
    </div>
  );
}
