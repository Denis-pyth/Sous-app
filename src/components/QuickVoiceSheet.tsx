import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic,
  Square,
  Pause,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { useVoiceDictation } from '../features/capture/hooks/useVoiceDictation';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import { DATA_SYNCED_EVENT } from '../lib/guestSync';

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
    canPause,
    audioLevels,
    hasLiveAudioMeter,
    toggleRecording,
    togglePause,
    resetVoice,
    clearVoiceError,
  } = useVoiceDictation(handleTranscript);

  const handleReset = () => {
    resetVoice();
    setTranscript('');
    setSavedSuccess(false);
  };

  const canReset =
    Boolean(transcript.trim() || savedSuccess || voiceError || elapsedSeconds > 0) &&
    voiceState !== 'transcribing';

  const formattedTimer = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;
  const formattedMax = `${String(Math.floor(maxSeconds / 60)).padStart(2, '0')}:${String(
    maxSeconds % 60
  ).padStart(2, '0')}`;
  const isActive = voiceState === 'recording' || voiceState === 'paused';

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

    window.dispatchEvent(new CustomEvent(DATA_SYNCED_EVENT));
    setSavedSuccess(true);
    setTranscript('');
  };

  const handleTranscribeAndCompile = () => {
    const cleaned = transcript.trim();
    if (!cleaned) return;

    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, cleaned);
    } catch {
      // ignore storage errors
    }
    setTranscript('');
    setSavedSuccess(false);
    onClose();
    navigate('/capture?mode=voice&autocompile=1');
  };

  const handleClose = () => {
    if (isActive) {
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
      title="Quick Voice"
      description={`${Math.round(maxSeconds / 60)}m cap`}
      maxWidthClass="max-w-sm"
    >
      <div className="flex flex-col items-center text-center space-y-6 py-2">
        {!isSupported ? (
          <p className="text-[14px] text-ink-secondary py-4">
            Voice recording is not supported in this browser. Use Write mode in Capture instead.
          </p>
        ) : (
          <>
            {/* Large Tabular Timer */}
            <div className="space-y-1">
              <p className="sekh-tabular text-[40px] font-medium tracking-[-0.02em] text-ink leading-none">
                {formattedTimer}
              </p>
              <p className="sekh-tabular text-[12px] text-ink-muted">
                / {formattedMax} max recording
              </p>
            </div>

            {/* Live Mic-Reactive Waveform */}
            <div
              className="flex items-center justify-center gap-1 h-10"
              aria-hidden="true"
            >
              {audioLevels.map((level, i) => {
                const useFallbackAnim = voiceState === 'recording' && !hasLiveAudioMeter;
                return (
                  <span
                    key={i}
                    className={`w-[3px] h-10 rounded-full origin-center transition-transform duration-75 ease-out ${
                      voiceState === 'recording' ? 'bg-accent' : 'bg-line-focus'
                    } ${useFallbackAnim ? 'animate-voice-bar' : ''}`}
                    style={{
                      transform: useFallbackAnim ? undefined : `scaleY(${level.toFixed(3)})`,
                      animationDelay: useFallbackAnim ? `${(i % 6) * 100}ms` : undefined,
                    }}
                  />
                );
              })}
            </div>

            {/* Centered Mic Control (+ Pause when active) */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center gap-3">
                {isActive && canPause && (
                  <button
                    type="button"
                    onClick={togglePause}
                    aria-label={voiceState === 'paused' ? 'Resume recording' : 'Pause recording'}
                    className="w-11 h-11 rounded-full border border-line bg-surface-2 text-ink flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {voiceState === 'paused' ? (
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    ) : (
                      <Pause className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={voiceState === 'transcribing'}
                  aria-label={isActive ? 'Stop recording' : 'Start voice recording'}
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                    isActive
                      ? 'bg-danger text-white'
                      : 'bg-accent-bg border border-accent-border text-accent hover:bg-cta-bg hover:text-cta-fg'
                  }`}
                >
                  {voiceState === 'transcribing' ? (
                    <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                  ) : isActive ? (
                    <Square className="w-5 h-5 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-6 h-6" aria-hidden="true" />
                  )}
                </button>
              </div>

              <p className="text-[12.5px] text-ink-muted">
                {voiceState === 'recording'
                  ? 'Tap square to stop and transcribe'
                  : voiceState === 'paused'
                  ? 'Paused — tap play to resume'
                  : voiceState === 'transcribing'
                  ? 'Transcribing your voice note…'
                  : 'Tap to start recording'}
              </p>

              {canReset && !transcript && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </>
        )}

        {/* Error notice with 429 Sign-in CTA */}
        {voiceError && (
          <div className="w-full flex items-start justify-between gap-3 p-3 rounded-[8px] bg-danger-bg border border-danger/25 text-[12.5px] text-danger text-left">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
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
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Saved Notice */}
        {savedSuccess && (
          <div className="w-full flex items-center justify-between gap-3 p-3 rounded-[8px] bg-accent-bg border border-accent-border text-[12.5px] text-accent">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Saved to Journal
            </span>
            <button
              type="button"
              onClick={() => {
                handleClose();
                navigate('/journal');
              }}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Open →
            </button>
          </div>
        )}

        {/* Preview Snippet + Dual Actions */}
        {transcript && (
          <div className="w-full space-y-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quick-voice-transcript"
                className="text-[12px] font-medium text-ink-secondary"
              >
                Transcript preview
              </label>
              <button
                type="button"
                onClick={handleReset}
                disabled={voiceState === 'transcribing'}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-muted hover:text-danger transition-colors cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
            <textarea
              id="quick-voice-transcript"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={3}
              className="w-full rounded-[8px] bg-canvas border border-line px-3 py-2.5 text-[13.5px] leading-relaxed text-ink focus:border-accent resize-y"
            />

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleTranscribeAndCompile}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13.5px] font-semibold transition-colors cursor-pointer"
              >
                <span>Transcribe &amp; Compile</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleSaveRawNote}
                className="w-full min-h-[40px] px-4 py-2 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-[13px] font-medium text-ink transition-colors cursor-pointer"
              >
                Save raw note to Journal
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
