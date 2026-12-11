import React, { useCallback } from 'react';
import { ArrowRight, Loader2, CheckCircle2, RotateCcw, AlertCircle, Mic, Square, Zap } from 'lucide-react';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import type { StandupFormat } from '../../../types/contracts';

interface BraindumpEditorProps {
  value: string;
  onChange: (val: string) => void;
  format: StandupFormat;
  onFormatChange: (fmt: StandupFormat) => void;
  autoCompileVoice: boolean;
  onAutoCompileVoiceChange: (enabled: boolean) => void;
  onProcess: (overrideText?: string) => void;
  onClear: () => void;
  isProcessing: boolean;
  saveStatus: 'saved' | 'saving' | 'idle';
  hasRestoredDraft: boolean;
  onDismissRestored: () => void;
  error?: string | null;
}

const FORMAT_PRESETS: { id: StandupFormat; label: string }[] = [
  { id: 'concise_slack', label: 'Concise Slack' },
  { id: 'detailed_manager', label: 'Detailed Manager' },
  { id: 'jira_comment', label: 'Jira Comment' },
];

const QUICK_STARTERS = [
  'Resolved supplier logistics delay & cleared freight',
  'Conducted on-site inspection & safety compliance audit',
  'Drafted contract brief & aligned with legal team',
  'Debugged token race condition & merged PR',
];

export function BraindumpEditor({
  value,
  onChange,
  format,
  onFormatChange,
  autoCompileVoice,
  onAutoCompileVoiceChange,
  onProcess,
  onClear,
  isProcessing,
  saveStatus,
  hasRestoredDraft,
  onDismissRestored,
  error,
}: BraindumpEditorProps) {
  const handleVoiceTranscript = useCallback(
    (transcript: string) => {
      const nextText = !value.trim()
        ? transcript
        : `${value.trimEnd()}\n${transcript}`;
      onChange(nextText);
      if (autoCompileVoice && nextText.trim()) {
        onProcess(nextText);
      }
    },
    [value, onChange, autoCompileVoice, onProcess]
  );

  const {
    isSupported: isVoiceSupported,
    voiceState,
    elapsedSeconds,
    maxSeconds,
    voiceError,
    toggleRecording,
  } = useVoiceDictation(handleVoiceTranscript);

  const formattedTimer = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
  const recordingProgressPct = Math.min(100, Math.round((elapsedSeconds / maxSeconds) * 100));
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isProcessing && value.trim()) {
        onProcess();
      }
    }
  };

  const appendStarter = (starter: string) => {
    if (!value.trim()) {
      onChange(starter);
    } else {
      onChange(`${value}\n• ${starter}`);
    }
  };

  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-3">
      {/* Restored Draft Notice */}
      {hasRestoredDraft && (
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary transition-all">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Restored your unsaved draft from this device.</span>
          </div>
          <button
            onClick={onDismissRestored}
            className="text-foreground-muted hover:text-foreground font-medium underline text-[11px] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Textarea Container */}
      <div className="relative rounded-xl bg-surface border border-border focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/20 transition-all duration-200">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What did you work on or handle today? Jot down bullet points, raw thoughts, or quick notes...&#10;&#10;e.g. Cleared 4 vendor invoices, handled the on-site safety walkthrough, drafted client agreement terms, but still waiting on regional approval."
          rows={6}
          className="w-full bg-transparent px-4 py-3.5 text-[14px] sm:text-[15px] leading-relaxed text-foreground placeholder:text-foreground-muted/50 resize-none outline-none"
        />

        {/* Footer inside Textarea */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-border/50 text-xs text-foreground-muted">
          <div className="flex items-center gap-3">
            {saveStatus === 'saved' && value.trim() && (
              <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Draft saved locally
              </span>
            )}
            {saveStatus === 'saving' && (
              <span className="flex items-center gap-1 text-[11px] text-amber-400 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Saving draft...
              </span>
            )}
            <span className="text-[11px] font-mono opacity-70">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isVoiceSupported && (
              <>
                <button
                  type="button"
                  onClick={() => onAutoCompileVoiceChange(!autoCompileVoice)}
                  disabled={isProcessing || voiceState === 'recording'}
                  className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
                    autoCompileVoice
                      ? 'bg-primary/10 border-primary/30 text-primary'
                      : 'bg-transparent border-transparent text-foreground-muted hover:text-foreground'
                  }`}
                  title="Automatically compile standup right after voice transcription finishes"
                >
                  <Zap className="w-3 h-3" />
                  <span>Auto-compile</span>
                </button>
                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={isProcessing || voiceState === 'transcribing'}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all cursor-pointer disabled:opacity-40 ${
                    voiceState === 'recording'
                      ? 'bg-destructive/15 border-destructive/40 text-destructive animate-pulse'
                      : voiceState === 'transcribing'
                      ? 'bg-primary/10 border-primary/30 text-primary'
                      : 'bg-surface-elevated border-border text-foreground-muted hover:text-foreground'
                  }`}
                  title={
                    voiceState === 'recording'
                      ? 'Stop voice recording and transcribe with Gemini (max 60s)'
                      : 'Record up to 60s voice braindump'
                  }
                >
                  {voiceState === 'recording' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span className="font-mono">
                        Stop {formattedTimer} / 1:00
                      </span>
                    </>
                  ) : voiceState === 'transcribing' ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Transcribing…</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3" />
                      <span>Voice</span>
                    </>
                  )}
                </button>
              </>
            )}
            {value.trim() && (
              <button
                type="button"
                onClick={onClear}
                disabled={isProcessing}
                className="flex items-center gap-1 px-2 py-1 rounded text-[11px] hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                title="Clear current text"
              >
                <RotateCcw className="w-3 h-3" />
                Clear
              </button>
            )}
            <span className="hidden sm:inline-block text-[11px] font-mono text-foreground-muted/60">
              Ctrl+Enter
            </span>
          </div>
        </div>

        {/* 60-second recording progress bar */}
        {voiceState === 'recording' && (
          <div className="h-0.5 w-full bg-border/40 overflow-hidden rounded-b-xl">
            <div
              className="h-full bg-destructive transition-all duration-1000 ease-linear"
              style={{ width: `${recordingProgressPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Quick Starters across professions */}
      {!value && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-medium text-foreground-muted tracking-wide uppercase">
            Example starters:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_STARTERS.map((starter, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => appendStarter(starter)}
                className="text-[12px] px-2.5 py-1 rounded-lg bg-surface hover:bg-surface-elevated border border-border text-foreground-muted hover:text-foreground transition-all cursor-pointer text-left"
              >
                + {starter}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Standup Format Preset Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider">
          Output Format:
        </span>
        <div className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-border">
          {FORMAT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onFormatChange(preset.id)}
              disabled={isProcessing}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                format === preset.id
                  ? 'bg-surface-elevated text-primary font-semibold border border-primary/20'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {(error || voiceError) && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error || voiceError}</span>
        </div>
      )}

      {/* Primary Action Button */}
      <button
        type="button"
        onClick={() => onProcess()}
        disabled={isProcessing || !value.trim()}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold transition-all duration-150 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Structuring your daily update…</span>
          </>
        ) : (
          <>
            <span>Compile Daily Work Update</span>
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </div>
  );
}
