import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mic, Square, Loader2, CheckCircle2, AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { useVoiceDictation } from '../features/capture/hooks/useVoiceDictation';
import { useWorkJournal } from '../features/journal/useWorkJournal';

interface QuickVoiceSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const DRAFT_STORAGE_KEY = 'sous_work_capture_draft';

export function QuickVoiceSheet({ isOpen, onClose }: QuickVoiceSheetProps) {
  const navigate = useNavigate();
  const { addLog } = useWorkJournal();
  const [transcript, setTranscript] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleTranscript = useCallback((text: string) => {
    setTranscript((prev) => (prev.trim() ? `${prev.trimEnd()}\n${text}` : text));
    setSavedSuccess(false);
  }, []);

  const {
    isSupported,
    voiceState,
    elapsedSeconds,
    maxSeconds,
    voiceError,
    voiceRequiresAuth,
    toggleRecording,
    clearVoiceError,
  } = useVoiceDictation(handleTranscript);

  const formattedTimer = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;
  const formattedMax = `${String(Math.floor(maxSeconds / 60)).padStart(2, '0')}:${String(
    maxSeconds % 60
  ).padStart(2, '0')}`;
  const progressPct = Math.min(100, Math.round((elapsedSeconds / maxSeconds) * 100));

  const handleSaveRawNote = () => {
    const cleaned = transcript.trim();
    if (!cleaned) return;

    addLog({
      rawText: cleaned,
      statusUpdate: cleaned,
      accomplishments: cleaned
        .split(/\n+/)
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 5),
      blockers: [],
      nextSteps: [],
      source: 'voice',
      isCompiled: false,
    });

    setSavedSuccess(true);
    setTranscript('');
  };

  const handleOpenInCapture = () => {
    const cleaned = transcript.trim();
    if (cleaned) {
      try {
        const existing = localStorage.getItem(DRAFT_STORAGE_KEY) || '';
        const merged = existing.trim() ? `${existing.trimEnd()}\n${cleaned}` : cleaned;
        localStorage.setItem(DRAFT_STORAGE_KEY, merged);
      } catch {
        // ignore storage errors
      }
    }
    setTranscript('');
    setSavedSuccess(false);
    onClose();
    navigate('/capture?mode=write');
  };

  const handleClose = () => {
    if (voiceState === 'recording') {
      toggleRecording();
    }
    setSavedSuccess(false);
    clearVoiceError();
    onClose();
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={handleClose}
      title="Quick voice note"
      description="Record up to 2 minutes from anywhere. Save directly to your Journal or open in Capture."
      maxWidthClass="w-full max-w-lg"
    >
      <div className="space-y-5">
        {/* Recorder Stage */}
        <div className="rounded-xl border border-border bg-surface-subtle p-6 flex flex-col items-center text-center">
          {!isSupported ? (
            <p className="text-[14px] text-foreground-muted">
              Voice recording is not supported in this browser. Switch to text capture instead.
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleRecording}
                disabled={voiceState === 'transcribing'}
                aria-label={
                  voiceState === 'recording' ? 'Stop recording' : 'Start voice recording'
                }
                className={`w-16 h-16 rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer active:scale-95 disabled:opacity-50 ${
                  voiceState === 'recording'
                    ? 'bg-destructive text-white shadow-md'
                    : 'bg-primary hover:bg-primary-hover text-primary-foreground shadow-sm'
                }`}
              >
                {voiceState === 'transcribing' ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : voiceState === 'recording' ? (
                  <Square className="w-5 h-5 fill-current" />
                ) : (
                  <Mic className="w-6 h-6" />
                )}
              </button>

              {/* Live Waveform Indicator */}
              {voiceState === 'recording' && (
                <div
                  className="flex items-center justify-center gap-1 h-7 mt-4"
                  aria-hidden="true"
                >
                  {[0, 120, 240, 80, 300, 160, 40].map((delay, i) => (
                    <span
                      key={i}
                      className="w-1 h-6 rounded-full bg-primary animate-voice-bar"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              )}

              <p className="font-heading text-[22px] font-semibold tabular-nums text-foreground mt-3">
                {formattedTimer}
                <span className="text-[13px] font-medium text-foreground-muted ml-1.5">
                  / {formattedMax}
                </span>
              </p>

              <p className="text-[13px] text-foreground-muted mt-1">
                {voiceState === 'recording'
                  ? 'Listening — tap the button to stop and transcribe'
                  : voiceState === 'transcribing'
                  ? 'Transcribing your voice note…'
                  : 'Tap to start recording'}
              </p>

              {voiceState === 'recording' && (
                <div className="w-full max-w-xs h-1 bg-border rounded-full overflow-hidden mt-4">
                  <div
                    className="h-full bg-primary transition-[width] duration-1000 ease-linear"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Error notice with retry */}
        {voiceError && (
          <div className="flex items-start justify-between gap-3 p-3.5 rounded-lg bg-destructive-muted border border-destructive/25 text-[13px] text-destructive">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words">{voiceError}</span>
            </div>
            {voiceRequiresAuth ? (
              <Link
                to="/auth"
                onClick={handleClose}
                className="font-semibold underline shrink-0 whitespace-nowrap"
              >
                Sign in free →
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  clearVoiceError();
                  toggleRecording();
                }}
                className="inline-flex items-center gap-1 font-medium underline shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Saved notice */}
        {savedSuccess && (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-success-subtle border border-primary-border text-[13px] text-success">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="font-medium">Saved to your Work Journal.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                handleClose();
                navigate('/journal');
              }}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              View Journal
            </button>
          </div>
        )}

        {/* Editable transcript area */}
        {transcript && (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="quick-voice-transcript"
                className="block text-[13px] font-medium text-foreground mb-1.5"
              >
                Transcript (editable)
              </label>
              <textarea
                id="quick-voice-transcript"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={4}
                className="w-full rounded-lg bg-background border border-border px-3.5 py-2.5 text-[14px] leading-relaxed text-foreground focus:border-border-focus resize-y"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleSaveRawNote}
                className="px-4 py-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer"
              >
                Save to Journal
              </button>
              <button
                type="button"
                onClick={handleOpenInCapture}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <span>Open in Capture</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
