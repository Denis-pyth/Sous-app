import React, { useCallback, useEffect } from 'react';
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
  resetNonce?: number;
}

const FORMAT_PRESETS: { id: StandupFormat; label: string }[] = [
  { id: 'concise_slack', label: 'Concise Slack' },
  { id: 'detailed_manager', label: 'Detailed Manager' },
  { id: 'jira_comment', label: 'Jira Comment' },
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
  resetNonce = 0,
}: BraindumpEditorProps) {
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
    audioLevels,
    hasLiveAudioMeter,
    toggleRecording,
    togglePause,
    resetVoice,
    clearVoiceError,
  } = useVoiceDictation(handleVoiceTranscript);

  useEffect(() => {
    if (resetNonce > 0) {
      resetVoice();
    }
  }, [resetNonce, resetVoice]);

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

  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const isActiveRecording = voiceState === 'recording' || voiceState === 'paused';

  return (
    <div className="space-y-4">
      {/* Restored Draft Notice */}
      {hasRestoredDraft && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[8px] bg-accent-bg border border-accent-border text-[13px] text-accent"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Restored your unsaved draft from this device.</span>
          </div>
          <button
            type="button"
            onClick={onDismissRestored}
            className="text-ink-muted hover:text-ink font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Compact Voice Recorder Bar (shown prominently in Voice mode) */}
      {mode === 'voice' && (
        <div
          role="tabpanel"
          aria-labelledby="tab-voice"
          className="rounded-[10px] bg-surface border border-line p-4 space-y-3"
        >
          {!isVoiceSupported ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13.5px] text-ink-secondary">
                Voice recording is unavailable in this browser. Switch to Write mode instead.
              </p>
              <button
                type="button"
                onClick={() => onModeChange('write')}
                className="px-3.5 py-2 rounded-[8px] bg-cta-bg text-cta-fg text-[13px] font-semibold cursor-pointer shrink-0"
              >
                Switch to Write
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3.5">
                {/* Circular Record / Stop Button */}
                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={isProcessing || voiceState === 'transcribing'}
                  aria-label={
                    isActiveRecording ? 'Stop recording and transcribe' : 'Start voice recording'
                  }
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-50 ${
                    isActiveRecording
                      ? 'bg-danger text-white'
                      : 'bg-accent-bg border border-accent-border text-accent hover:bg-cta-bg hover:text-cta-fg'
                  }`}
                >
                  {voiceState === 'transcribing' ? (
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  ) : isActiveRecording ? (
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>

                {isActiveRecording && canPause && (
                  <button
                    type="button"
                    onClick={togglePause}
                    aria-label={voiceState === 'paused' ? 'Resume recording' : 'Pause recording'}
                    className="w-9 h-9 rounded-full border border-line bg-surface-2 hover:border-line-focus text-ink flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    {voiceState === 'paused' ? (
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                {/* Timer & Status */}
                <div className="min-w-0 flex-1">
                  <p className="sekh-tabular text-[16px] font-semibold text-ink leading-none">
                    {formattedTimer}{' '}
                    <span className="text-[12.5px] font-normal text-ink-muted">
                      / {formattedMax}
                    </span>
                  </p>
                  <p className="text-[12.5px] text-ink-muted mt-1">
                    {voiceState === 'recording'
                      ? 'Recording — tap stop when finished'
                      : voiceState === 'paused'
                      ? 'Paused — resume or tap stop'
                      : voiceState === 'transcribing'
                      ? 'Transcribing audio…'
                      : 'Tap the mic to record your update'}
                  </p>
                </div>

                {/* Live Mic-Reactive Waveform */}
                <div
                  aria-hidden="true"
                  className="flex items-center gap-[3px] h-7 shrink-0 ml-auto"
                >
                  {audioLevels.map((level, i) => {
                    const useFallbackAnim = voiceState === 'recording' && !hasLiveAudioMeter;
                    return (
                      <span
                        key={i}
                        className={`w-[3px] h-7 rounded-full origin-center transition-transform duration-75 ease-out ${
                          voiceState === 'recording' ? 'bg-accent' : 'bg-line-focus'
                        } ${useFallbackAnim ? 'animate-voice-bar' : ''}`}
                        style={{
                          transform: useFallbackAnim ? undefined : `scaleY(${level.toFixed(3)})`,
                          animationDelay: useFallbackAnim ? `${(i % 6) * 110}ms` : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Progress track */}
              <div className="w-full h-1 bg-surface-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent transition-[width] duration-1000 ease-linear"
                  style={{ width: `${recordingProgressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-3 text-[12.5px] text-ink-muted pt-0.5">
                <span>Transcript appears below for quick edits.</span>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none text-ink shrink-0">
                  <input
                    type="checkbox"
                    checked={autoCompileVoice}
                    onChange={(e) => onAutoCompileVoiceChange(e.target.checked)}
                    disabled={isProcessing || isActiveRecording}
                    className="w-3.5 h-3.5 rounded accent-[var(--accent)] cursor-pointer"
                  />
                  <span>Auto-compile</span>
                </label>
              </div>
            </>
          )}
        </div>
      )}

      {/* Open Editable Transcript / Note Textarea */}
      <div
        role={mode === 'write' ? 'tabpanel' : undefined}
        aria-labelledby={mode === 'write' ? 'tab-write' : undefined}
        className="rounded-[10px] bg-surface border border-line focus-within:border-accent transition-colors overflow-hidden"
      >
        <label htmlFor="capture-note-editor" className="sr-only">
          {mode === 'voice' ? 'Captured transcript' : 'Work notes'}
        </label>
        <textarea
          id="capture-note-editor"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            mode === 'voice'
              ? 'Your transcribed voice note will appear here — edit freely or type directly…'
              : 'Write freely about what you worked on, finished, or ran into today…\n\nExample: Finalized client onboarding deck, resolved API timeout issue, waiting on review before tomorrow’s standup.'
          }
          rows={mode === 'voice' ? 7 : 10}
          className="w-full bg-transparent px-4 py-3.5 text-[14.5px] leading-relaxed text-ink placeholder:text-ink-muted/70 resize-y outline-none min-h-[180px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-line-subtle bg-sidebar/50 text-[12px] text-ink-muted">
          <div className="flex items-center gap-3">
            {saveStatus === 'saved' && value.trim() && (
              <span className="inline-flex items-center gap-1.5 text-accent font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Saved locally</span>
              </span>
            )}
            {saveStatus === 'saving' && value.trim() && (
              <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Saving…</span>
              </span>
            )}
            <span className="sekh-tabular">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {(value.trim() || elapsedSeconds > 0 || voiceError) && (
              <button
                type="button"
                onClick={() => {
                  resetVoice();
                  onClear();
                }}
                disabled={isProcessing}
                className="inline-flex items-center gap-1 hover:text-danger transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
            <span className="hidden sm:inline sekh-tabular">⌘/Ctrl+Enter</span>
          </div>
        </div>
      </div>

      {/* Error Banner with 429 Sign-in CTA */}
      {(error || voiceError) && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 px-4 py-3 rounded-[8px] bg-danger-bg border border-danger/25 text-[13px] text-danger"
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

      {/* Output Style Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
        <span className="text-[12.5px] font-medium text-ink-secondary">Output style</span>
        <div
          role="radiogroup"
          aria-label="Standup output style"
          className="grid grid-cols-3 p-0.5 rounded-[8px] bg-surface-2 border border-line"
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
                className={`px-2.5 py-1.5 rounded-[6px] text-[12px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-surface text-ink font-semibold shadow-sm'
                    : 'text-ink-muted hover:text-ink font-medium'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 50/50 Bottom Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onSaveRaw}
          disabled={isProcessing || !value.trim()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-ink text-[13.5px] font-semibold transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <BookmarkCheck className="w-4 h-4 text-accent" aria-hidden="true" />
          <span>Save note to Journal</span>
        </button>

        <button
          type="button"
          onClick={() => onProcess()}
          disabled={isProcessing || !value.trim()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13.5px] font-semibold transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
  );
}
