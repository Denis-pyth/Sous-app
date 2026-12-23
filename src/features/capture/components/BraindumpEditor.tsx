import React, { useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Loader2,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  Mic,
  Square,
  Pause,
  Play,
  SquarePen,
  BookmarkCheck,
} from 'lucide-react';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import type { StandupFormat } from '../../../types/contracts';

export type CaptureMode = 'voice' | 'write';

interface BraindumpEditorProps {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
  value: string;
  onChange: (val: string) => void;
  onVoiceCaptured: (transcript: string) => void;
  format: StandupFormat;
  onFormatChange: (fmt: StandupFormat) => void;
  autoCompileVoice: boolean;
  onAutoCompileVoiceChange: (enabled: boolean) => void;
  onSaveRaw: () => void;
  onProcess: (overrideText?: string) => void;
  onClear: () => void;
  isProcessing: boolean;
  saveStatus: 'saved' | 'saving' | 'idle';
  hasRestoredDraft: boolean;
  onDismissRestored: () => void;
  error?: string | null;
  errorRequiresAuth?: boolean;
}

const FORMAT_PRESETS: { id: StandupFormat; label: string }[] = [
  { id: 'concise_slack', label: 'Concise update' },
  { id: 'detailed_manager', label: 'Detailed report' },
  { id: 'jira_comment', label: 'Ticket note' },
];

const QUICK_STARTERS = [
  'Cleared client deliverables and sent final proposal for review',
  'Resolved supplier logistics delay and updated delivery schedule',
  'Completed site inspection and documented compliance sign-off',
  'Fixed authentication edge case and verified production rollout',
];

export function BraindumpEditor({
  mode,
  onModeChange,
  value,
  onChange,
  onVoiceCaptured,
  format,
  onFormatChange,
  autoCompileVoice,
  onAutoCompileVoiceChange,
  onSaveRaw,
  onProcess,
  onClear,
  isProcessing,
  saveStatus,
  hasRestoredDraft,
  onDismissRestored,
  error,
  errorRequiresAuth = false,
}: BraindumpEditorProps) {
  const voiceTabRef = useRef<HTMLButtonElement>(null);
  const writeTabRef = useRef<HTMLButtonElement>(null);

  const handleVoiceTranscript = useCallback(
    (transcript: string) => {
      onVoiceCaptured(transcript);
      const nextText = !value.trim() ? transcript : `${value.trimEnd()}\n${transcript}`;
      if (autoCompileVoice && nextText.trim()) {
        onProcess(nextText);
      }
    },
    [value, onVoiceCaptured, autoCompileVoice, onProcess]
  );

  const {
    isSupported: isVoiceSupported,
    voiceState,
    elapsedSeconds,
    maxSeconds,
    voiceError,
    voiceRequiresAuth,
    canPause,
    toggleRecording,
    togglePause,
    clearVoiceError,
  } = useVoiceDictation(handleVoiceTranscript);

  const formattedTimer = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;
  const formattedMax = `${String(Math.floor(maxSeconds / 60)).padStart(2, '0')}:${String(
    maxSeconds % 60
  ).padStart(2, '0')}`;
  const recordingProgressPct = Math.min(100, Math.round((elapsedSeconds / maxSeconds) * 100));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isProcessing && value.trim()) {
        onProcess();
      }
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: CaptureMode = mode === 'voice' ? 'write' : 'voice';
      onModeChange(next);
      (next === 'voice' ? voiceTabRef : writeTabRef).current?.focus();
    }
  };

  const appendStarter = (starter: string) => {
    if (!value.trim()) {
      onChange(starter);
    } else {
      onChange(`${value}\n- ${starter}`);
    }
  };

  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const isActiveRecording = voiceState === 'recording' || voiceState === 'paused';

  return (
    <div className="space-y-5">
      {/* Equal-Prominence Segmented Mode Switch (Voice Recording | Write Text) */}
      <div
        role="tablist"
        aria-label="Capture method"
        onKeyDown={handleTabKeyDown}
        className="grid grid-cols-2 p-1 rounded-xl bg-surface border border-border shadow-sm"
      >
        <button
          ref={voiceTabRef}
          id="tab-voice"
          type="button"
          role="tab"
          aria-selected={mode === 'voice'}
          tabIndex={mode === 'voice' ? 0 : -1}
          onClick={() => onModeChange('voice')}
          className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-[14px] font-semibold transition-colors duration-150 cursor-pointer ${
            mode === 'voice'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground-muted hover:text-foreground'
          }`}
        >
          <Mic className="w-4 h-4" aria-hidden="true" />
          <span>Voice Recording</span>
        </button>

        <button
          ref={writeTabRef}
          id="tab-write"
          type="button"
          role="tab"
          aria-selected={mode === 'write'}
          tabIndex={mode === 'write' ? 0 : -1}
          onClick={() => onModeChange('write')}
          className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-[14px] font-semibold transition-colors duration-150 cursor-pointer ${
            mode === 'write'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground-muted hover:text-foreground'
          }`}
        >
          <SquarePen className="w-4 h-4" aria-hidden="true" />
          <span>Write Text</span>
        </button>
      </div>

      {/* Restored Draft Notice */}
      {hasRestoredDraft && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-primary-subtle border border-primary-border text-[13px] text-primary"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Restored your unsaved draft from this device.</span>
          </div>
          <button
            type="button"
            onClick={onDismissRestored}
            className="text-foreground-muted hover:text-foreground font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Voice Recording Panel */}
      {mode === 'voice' && (
        <div
          role="tabpanel"
          aria-labelledby="tab-voice"
          className="space-y-4"
        >
          <div className="rounded-xl bg-surface border border-border p-8 sm:p-10 shadow-sm flex flex-col items-center text-center">
            {!isVoiceSupported ? (
              <div className="space-y-3 max-w-sm">
                <p className="text-[15px] font-medium text-foreground">
                  Voice recording is unavailable in this browser.
                </p>
                <p className="text-[14px] text-foreground-muted">
                  Switch to Write Text to type your work notes instead.
                </p>
                <button
                  type="button"
                  onClick={() => onModeChange('write')}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold cursor-pointer"
                >
                  Switch to Write Text
                </button>
              </div>
            ) : (
              <>
                {/* Main Record / Stop Button */}
                <div className="flex items-center gap-4">
                  {isActiveRecording && canPause && (
                    <button
                      type="button"
                      onClick={togglePause}
                      aria-label={voiceState === 'paused' ? 'Resume recording' : 'Pause recording'}
                      className="w-12 h-12 rounded-full border border-border bg-surface hover:bg-surface-elevated text-foreground flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {voiceState === 'paused' ? (
                        <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                      ) : (
                        <Pause className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleRecording}
                    disabled={isProcessing || voiceState === 'transcribing'}
                    aria-label={
                      isActiveRecording
                        ? 'Stop recording and transcribe'
                        : 'Start voice recording'
                    }
                    className={`w-20 h-20 rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer active:scale-95 disabled:opacity-50 ${
                      isActiveRecording
                        ? 'bg-destructive text-white shadow-md'
                        : 'bg-primary hover:bg-primary-hover text-primary-foreground shadow-sm'
                    }`}
                  >
                    {voiceState === 'transcribing' ? (
                      <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
                    ) : isActiveRecording ? (
                      <Square className="w-6 h-6 fill-current" aria-hidden="true" />
                    ) : (
                      <Mic className="w-7 h-7" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Live Audio Bars */}
                {voiceState === 'recording' && (
                  <div
                    className="flex items-center justify-center gap-1.5 h-8 mt-5"
                    aria-hidden="true"
                  >
                    {[0, 120, 240, 80, 300, 160, 40, 200, 100].map((delay, i) => (
                      <span
                        key={i}
                        className="w-1 h-7 rounded-full bg-primary animate-voice-bar"
                        style={{ animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </div>
                )}

                {/* Timer */}
                <p className="font-heading text-[28px] font-bold tabular-nums text-foreground mt-4 leading-none">
                  {formattedTimer}
                  <span className="text-[14px] font-medium text-foreground-muted ml-1.5">
                    / {formattedMax}
                  </span>
                </p>

                <p className="text-[14px] text-foreground-muted mt-2">
                  {voiceState === 'recording'
                    ? 'Recording… speak naturally, then tap Stop to transcribe.'
                    : voiceState === 'paused'
                    ? 'Recording paused — resume or tap Stop to transcribe.'
                    : voiceState === 'transcribing'
                    ? 'Transcribing your voice note…'
                    : 'Tap to start recording your work note'}
                </p>

                {/* Progress Bar */}
                {isActiveRecording && (
                  <div className="w-full max-w-sm h-1.5 bg-surface-elevated rounded-full overflow-hidden mt-5">
                    <div
                      className="h-full bg-primary transition-[width] duration-1000 ease-linear"
                      style={{ width: `${recordingProgressPct}%` }}
                    />
                  </div>
                )}

                {/* Quiet helper & optional auto-compile toggle */}
                <div className="w-full mt-6 pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-foreground-muted">
                  <span>Your recording is transcribed into editable text below.</span>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none text-foreground">
                    <input
                      type="checkbox"
                      checked={autoCompileVoice}
                      onChange={(e) => onAutoCompileVoiceChange(e.target.checked)}
                      disabled={isProcessing || isActiveRecording}
                      className="w-4 h-4 rounded accent-primary cursor-pointer"
                    />
                    <span>Auto-compile after recording</span>
                  </label>
                </div>
              </>
            )}
          </div>

          {/* Editable Transcription Box (shown once audio is transcribed or draft exists) */}
          {value && (
            <div className="rounded-xl bg-surface border border-border focus-within:border-border-focus transition-colors shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-surface-subtle">
                <label
                  htmlFor="voice-transcript-editor"
                  className="text-[13px] font-medium text-foreground"
                >
                  Captured transcript (editable)
                </label>
                <button
                  type="button"
                  onClick={onClear}
                  disabled={isProcessing}
                  className="inline-flex items-center gap-1 text-[13px] text-foreground-muted hover:text-destructive transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
              <textarea
                id="voice-transcript-editor"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={5}
                className="w-full bg-transparent px-4 py-3.5 text-[15px] leading-relaxed text-foreground resize-y outline-none"
              />
              <div className="flex items-center justify-between px-4 py-2 border-t border-border text-[13px] text-foreground-muted">
                <span>
                  {saveStatus === 'saved'
                    ? 'Draft saved locally'
                    : saveStatus === 'saving'
                    ? 'Saving draft…'
                    : 'Local draft'}
                </span>
                <span className="tabular-nums">
                  {wordCount} {wordCount === 1 ? 'word' : 'words'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Write Text Panel */}
      {mode === 'write' && (
        <div
          role="tabpanel"
          aria-labelledby="tab-write"
          className="space-y-4"
        >
          <div className="rounded-xl bg-surface border border-border focus-within:border-border-focus transition-colors shadow-sm overflow-hidden">
            <label htmlFor="capture-write-editor" className="sr-only">
              Write your daily work notes
            </label>
            <textarea
              id="capture-write-editor"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write freely about what you worked on, finished, or ran into today…&#10;&#10;For example: Finalised client onboarding deck, cleared 4 vendor invoices, resolved a delivery bottleneck, and waiting on regional approval before tomorrow's review."
              rows={8}
              className="w-full bg-transparent px-4 sm:px-5 py-4 text-[16px] sm:text-[15px] leading-relaxed text-foreground placeholder:text-foreground-muted/65 resize-y outline-none min-h-[210px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-border bg-surface-subtle text-[13px] text-foreground-muted">
              <div className="flex items-center gap-3">
                {saveStatus === 'saved' && value.trim() && (
                  <span className="inline-flex items-center gap-1.5 text-success font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Draft saved locally</span>
                  </span>
                )}
                {saveStatus === 'saving' && value.trim() && (
                  <span className="inline-flex items-center gap-1.5 text-warning font-medium">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Saving…</span>
                  </span>
                )}
                <span className="tabular-nums">
                  {wordCount} {wordCount === 1 ? 'word' : 'words'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {value.trim() && (
                  <button
                    type="button"
                    onClick={onClear}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1 hover:text-destructive transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
                <span className="hidden sm:inline text-foreground-muted/75">Ctrl+Enter</span>
              </div>
            </div>
          </div>

          {/* Optional Profession-Neutral Starters when empty */}
          {!value.trim() && (
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-foreground-muted">
                Quick examples to start with
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => appendStarter(starter)}
                    className="text-[13px] px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-elevated border border-border text-foreground-muted hover:text-foreground transition-colors cursor-pointer text-left"
                  >
                    + {starter}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Banner with Retry */}
      {(error || voiceError) && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 px-4 py-3 rounded-lg bg-destructive-muted border border-destructive/25 text-[13px] text-destructive"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="min-w-0 break-words">{error || voiceError}</span>
          </div>
          {errorRequiresAuth || voiceRequiresAuth ? (
            <Link
              to="/auth"
              className="font-semibold underline shrink-0 whitespace-nowrap"
            >
              Sign in free →
            </Link>
          ) : (
            voiceError && (
              <button
                type="button"
                onClick={() => {
                  clearVoiceError();
                  toggleRecording();
                }}
                className="font-semibold underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            )
          )}
        </div>
      )}

      {/* Output Preset + Independent Save / Compile Actions */}
      <div className="rounded-xl bg-surface border border-border p-4 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-[13px] font-medium text-foreground-muted">
            Standup output style
          </span>
          <div
            role="radiogroup"
            aria-label="Standup output style"
            className="inline-flex items-center p-0.5 rounded-lg bg-surface-subtle border border-border"
          >
            {FORMAT_PRESETS.map((preset) => {
              const active = format === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onFormatChange(preset.id)}
                  disabled={isProcessing}
                  className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-surface text-primary font-semibold shadow-sm'
                      : 'text-foreground-muted hover:text-foreground'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={onSaveRaw}
            disabled={isProcessing || !value.trim()}
            className="sm:flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-foreground text-[14px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <BookmarkCheck className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Save note to Journal</span>
          </button>

          <button
            type="button"
            onClick={() => onProcess()}
            disabled={isProcessing || !value.trim()}
            className="sm:flex-[1.3] min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Compiling standup…</span>
              </>
            ) : (
              <>
                <span>Compile standup</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
