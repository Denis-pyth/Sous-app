import { useState, useRef, useCallback, useEffect } from 'react';
import { toFriendlyError } from '../../../lib/friendlyError';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const MAX_VOICE_SECONDS = 120;
export const WAVEFORM_BAR_COUNT = 12;

const RESTING_LEVELS = [0.16, 0.24, 0.34, 0.22, 0.42, 0.28, 0.44, 0.26, 0.36, 0.22, 0.28, 0.16];
const SILENT_LEVELS = new Array<number>(WAVEFORM_BAR_COUNT).fill(0.08);
const BAR_WEIGHTS = [0.72, 0.82, 0.9, 0.96, 1, 1, 1, 1, 0.96, 0.9, 0.82, 0.72];

export type VoiceState = 'idle' | 'recording' | 'paused' | 'transcribing';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'audio/webm';
}

export function useVoiceDictation(onTranscript: (text: string) => void) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceRequiresAuth, setVoiceRequiresAuth] = useState(false);
  const [canPause, setCanPause] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>(RESTING_LEVELS);
  const [hasLiveAudioMeter, setHasLiveAudioMeter] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const speechRecRef = useRef<any>(null);
  const stopRef = useRef<() => void>(() => {});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef(0);
  const levelsRef = useRef<number[]>(SILENT_LEVELS.slice());
  const discardNextStopRef = useRef(false);

  const hasMediaRecorder =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined';

  const hasSpeechRec =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const isSupported = hasMediaRecorder || hasSpeechRec;

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => {
        const next = s + 1;
        if (next >= MAX_VOICE_SECONDS) {
          stopRef.current();
        }
        return next;
      });
    }, 1000);
  }, [stopTimer]);

  const stopAudioMeter = useCallback((resetToResting: boolean) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const next = resetToResting ? RESTING_LEVELS : SILENT_LEVELS;
    levelsRef.current = next.slice();
    setAudioLevels(next);
  }, []);

  const teardownAudioContext = useCallback(() => {
    stopAudioMeter(true);
    try {
      sourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    try {
      analyserRef.current?.disconnect();
    } catch {
      // ignore
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    sourceRef.current = null;
    analyserRef.current = null;
    setHasLiveAudioMeter(false);
  }, [stopAudioMeter]);

  const startAudioLoop = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const timeData = new Uint8Array(analyser.fftSize);
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    lastFrameMsRef.current = 0;

    const tick = (now: number) => {
      const currentAnalyser = analyserRef.current;
      if (!currentAnalyser) return;

      if (now - lastFrameMsRef.current >= 35) {
        lastFrameMsRef.current = now;
        currentAnalyser.getByteTimeDomainData(timeData);
        currentAnalyser.getByteFrequencyData(freqData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const normalized = (timeData[i] - 128) / 128;
          sumSq += normalized * normalized;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        const isSilent = rms < 0.012;
        const rmsBoost = Math.min(1, rms * 5.2);

        const prev = levelsRef.current;
        const next: number[] = new Array(WAVEFORM_BAR_COUNT);

        for (let bar = 0; bar < WAVEFORM_BAR_COUNT; bar++) {
          let target = 0.08;
          if (!isSilent) {
            const binStart = 1 + bar * 2;
            const binAvg =
              ((freqData[binStart] || 0) + (freqData[binStart + 1] || 0)) / (2 * 255);
            const raw = (binAvg * 0.65 + rmsBoost * 0.55) * BAR_WEIGHTS[bar];
            target = Math.max(0.1, Math.min(1, raw * 1.15));
          }
          next[bar] = prev[bar] * 0.42 + target * 0.58;
        }

        levelsRef.current = next;
        setAudioLevels(next);
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const initAudioMeter = useCallback(
    (stream: MediaStream) => {
      teardownAudioContext();
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        const source = ctx.createMediaStreamSource(stream);
        // Never connect to ctx.destination so the user never hears mic feedback
        source.connect(analyser);
        ctx.resume().catch(() => {});

        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        sourceRef.current = source;
        levelsRef.current = SILENT_LEVELS.slice();
        setAudioLevels(SILENT_LEVELS);
        setHasLiveAudioMeter(true);
        startAudioLoop();
      } catch {
        setHasLiveAudioMeter(false);
      }
    },
    [startAudioLoop, teardownAudioContext]
  );

  const cleanupMedia = useCallback(() => {
    stopTimer();
    teardownAudioContext();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    setCanPause(false);
  }, [stopTimer, teardownAudioContext]);

  useEffect(() => {
    return () => {
      cleanupMedia();
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [cleanupMedia]);

  const startBrowserSpeechFallback = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Voice recording is not supported in this browser.');
      setVoiceState('idle');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    speechRecRef.current = recognition;

    let collected = '';
    recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          collected += (collected ? ' ' : '') + event.results[i][0].transcript.trim();
        }
      }
    };
    recognition.onerror = (event: any) => {
      setVoiceError(`Microphone error: ${event.error || 'permission denied'}`);
      setVoiceState('idle');
      cleanupMedia();
    };
    recognition.onend = () => {
      const shouldDiscard = discardNextStopRef.current;
      discardNextStopRef.current = false;
      if (!shouldDiscard && collected.trim()) {
        onTranscript(collected.trim());
      }
      setVoiceState('idle');
      cleanupMedia();
    };

    discardNextStopRef.current = false;
    setElapsedSeconds(0);
    setCanPause(false);
    setVoiceState('recording');
    startTimer();
    recognition.start();
  }, [cleanupMedia, onTranscript, startTimer]);

  const startRecording = useCallback(async () => {
    setVoiceError(null);
    setVoiceRequiresAuth(false);

    if (!hasMediaRecorder) {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      initAudioMeter(stream);

      const mimeType = pickSupportedMimeType();
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      discardNextStopRef.current = false;

      setCanPause(
        typeof recorder.pause === 'function' && typeof recorder.resume === 'function'
      );

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        if (discardNextStopRef.current) {
          discardNextStopRef.current = false;
          cleanupMedia();
          setVoiceState('idle');
          return;
        }

        const audioBlob = new Blob(chunksRef.current, { type: mimeType.split(';')[0] });
        cleanupMedia();

        if (audioBlob.size < 500) {
          setVoiceState('idle');
          return;
        }

        setVoiceState('transcribing');
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const response = await fetch(`${API_BASE_URL}/api/capture/transcribe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              audioBase64,
              mimeType: mimeType.split(';')[0],
            }),
          });

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            if (response.status === 429 && data.requiresAuth) {
              setVoiceRequiresAuth(true);
            }
            throw new Error(
              toFriendlyError(
                data.error,
                "Couldn't transcribe that recording right now. Try again or switch to Write."
              )
            );
          }

          if (data.transcript) {
            onTranscript(data.transcript);
          }
        } catch (err) {
          setVoiceError(
            toFriendlyError(
              err,
              "Couldn't transcribe that recording right now. Try again or switch to Write."
            )
          );
        } finally {
          setVoiceState('idle');
        }
      };

      setElapsedSeconds(0);
      setVoiceState('recording');
      startTimer();
      recorder.start(250);
    } catch (err) {
      cleanupMedia();
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow microphone permission in your browser.'
          : 'Could not access microphone. Check your audio input device.';
      setVoiceError(msg);
      setVoiceState('idle');
    }
  }, [cleanupMedia, hasMediaRecorder, initAudioMeter, onTranscript, startBrowserSpeechFallback, startTimer]);

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording' && typeof recorder.pause === 'function') {
      recorder.pause();
      stopTimer();
      stopAudioMeter(false);
      setVoiceState('paused');
    }
  }, [stopAudioMeter, stopTimer]);

  const resumeRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'paused' && typeof recorder.resume === 'function') {
      recorder.resume();
      startTimer();
      audioCtxRef.current?.resume().catch(() => {});
      startAudioLoop();
      setVoiceState('recording');
    }
  }, [startAudioLoop, startTimer]);

  const stopRecording = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
      return;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupMedia();
      setVoiceState('idle');
    }
  }, [cleanupMedia]);

  useEffect(() => {
    stopRef.current = stopRecording;
  }, [stopRecording]);

  const toggleRecording = useCallback(() => {
    if (voiceState === 'recording' || voiceState === 'paused') {
      stopRecording();
    } else if (voiceState === 'idle') {
      startRecording();
    }
  }, [voiceState, startRecording, stopRecording]);

  const togglePause = useCallback(() => {
    if (voiceState === 'recording') {
      pauseRecording();
    } else if (voiceState === 'paused') {
      resumeRecording();
    }
  }, [voiceState, pauseRecording, resumeRecording]);

  const resetVoice = useCallback(() => {
    discardNextStopRef.current = true;
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    cleanupMedia();
    setElapsedSeconds(0);
    setVoiceState('idle');
    setVoiceError(null);
    setVoiceRequiresAuth(false);
  }, [cleanupMedia]);

  return {
    isSupported,
    voiceState,
    elapsedSeconds,
    maxSeconds: MAX_VOICE_SECONDS,
    voiceError,
    voiceRequiresAuth,
    canPause,
    audioLevels,
    hasLiveAudioMeter,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    toggleRecording,
    togglePause,
    resetVoice,
    clearVoiceError: () => {
      setVoiceError(null);
      setVoiceRequiresAuth(false);
    },
  };
}
