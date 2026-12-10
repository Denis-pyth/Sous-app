import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { useAutosaveDraft } from '../hooks/useAutosaveDraft';
import { useAuth } from '../hooks/useAuth';
import { useCaptureMutation } from '../features/capture/hooks/useCaptureMutation';
import { useIntegrationDispatch } from '../features/capture/hooks/useIntegrationDispatch';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import { BraindumpEditor } from '../features/capture/components/BraindumpEditor';
import { StandupResultCard } from '../features/capture/components/StandupResultCard';
import { ExtractedTodoList } from '../features/capture/components/ExtractedTodoList';
import { SignInModal } from '../components/SignInModal';
import type { CaptureResult, TodoItem } from '../features/capture/types';
import type { StandupFormat } from '../types/contracts';

const FORMAT_STORAGE_KEY = 'logit_standup_format';

export function Capture() {
  const { user } = useAuth();
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [signInPrompt, setSignInPrompt] = useState<{ title: string; description: string }>({
    title: 'Sign in to save your work',
    description: 'Keep your daily proof-of-work history permanently and sync across devices.',
  });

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

  const captureMutation = useCaptureMutation();
  const {
    notionStatus,
    jiraStatus,
    slackStatus,
    remindersStatus,
    pushToNotion,
    pushToJira,
    pushToSlack,
    addTodosToReminders,
  } = useIntegrationDispatch();

  const { addLog, updateLog } = useWorkJournal();
  const [justLogged, setJustLogged] = useState(false);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);

  const handleProcess = () => {
    captureMutation.mutate({ rawText, format: standupFormat }, {
      onSuccess: (data) => {
        setResult(data);
        // Automatically preserve in Work Journal
        const saved = addLog({
          rawText,
          statusUpdate: data.statusUpdate,
          accomplishments: data.accomplishments || [],
          blockers: data.blockers || [],
          nextSteps: data.todos || [],
        });
        setLastLoggedId(saved.id);
        setJustLogged(true);
      },
    });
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
  };

  const requireAuthFor = (actionName: string, callback: () => void) => {
    if (!user) {
      setSignInPrompt({
        title: `Sign in to ${actionName}`,
        description: `Create a free account to sync your work evidence to ${actionName} and keep your history safe.`,
      });
      setShowSignInModal(true);
      return;
    }
    callback();
  };

  return (
    <div className="flex flex-col min-h-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Daily Work Log
        </h1>
        <p className="text-[14px] text-foreground-muted">
          Log what you accomplished, handled, or tackled today. Logit turns your raw notes into a crisp daily update and permanent proof of work.
        </p>
      </header>

      {/* Editor & Input */}
      <div className="space-y-6">
        <BraindumpEditor
          value={rawText}
          onChange={setRawText}
          format={standupFormat}
          onFormatChange={handleFormatChange}
          onProcess={handleProcess}
          onClear={handleClear}
          isProcessing={captureMutation.isPending}
          saveStatus={saveStatus}
          hasRestoredDraft={hasRestoredDraft}
          onDismissRestored={dismissRestoredNotice}
          error={captureMutation.error?.message}
        />

        {/* Results view when generated */}
        {result && (
          <div className="space-y-6 pt-2 animate-in fade-in-50 duration-300">
            {/* Auto-logged to Journal notification banner */}
            {justLogged && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="font-medium">
                    Evidence automatically logged to your Work Journal!
                  </span>
                </div>
                <Link
                  to="/journal"
                  className="flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>View Timeline →</span>
                </Link>
              </div>
            )}

            {/* Formatted Standup Card */}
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

            {/* Extracted To-dos List */}
            {result.todos.length > 0 && (
              <ExtractedTodoList
                todos={result.todos}
                onAddSelectedToReminders={(selected: TodoItem[]) => addTodosToReminders(selected)}
                isAdding={remindersStatus.loading}
                isDone={remindersStatus.done}
                error={remindersStatus.error}
              />
            )}
          </div>
        )}
      </div>

      {/* Sign-In Trigger Modal */}
      <SignInModal
        isOpen={showSignInModal}
        onClose={() => setShowSignInModal(false)}
        title={signInPrompt.title}
        description={signInPrompt.description}
      />
    </div>
  );
}
