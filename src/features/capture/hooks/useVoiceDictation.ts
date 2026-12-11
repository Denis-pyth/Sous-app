import { useState, useRef, useCallback, useEffect } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const MAX_VOICE_SECONDS = 60;

export type VoiceState = 'idle' | 'recording' | 'transcribing';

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

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const speechRecRef = useRef<any>(null);
  const stopRef = useRef<() => void>(() => {});

  const isSupported =
    typeof window !== 'undefined' &&
    (Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') ||
      Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition));

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  }, []);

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
      if (collected.trim()) {
        onTranscript(collected.trim());
      }
      setVoiceState('idle');
      cleanupMedia();
    };

    setElapsedSeconds(0);
    setVoiceState('recording');
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => {
        const next = s + 1;
        if (next >= MAX_VOICE_SECONDS) {
          stopRef.current();
        }
        return next;
      });
    }, 1000);
    recognition.start();
  }, [cleanupMedia, onTranscript]);

  const startRecording = useCallback(async () => {
    setVoiceError(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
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
            body: JSON.stringify({
              audioBase64,
              mimeType: mimeType.split(';')[0],
            }),
          });

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(data.error || `Transcription failed (${response.status})`);
          }

          if (data.transcript) {
            onTranscript(data.transcript);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Failed to transcribe voice note.';
          setVoiceError(msg);
        } finally {
          setVoiceState('idle');
        }
      };

      setElapsedSeconds(0);
      setVoiceState('recording');
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((s) => {
          const next = s + 1;
          if (next >= MAX_VOICE_SECONDS) {
            stopRef.current();
          }
          return next;
        });
      }, 1000);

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
  }, [cleanupMedia, onTranscript, startBrowserSpeechFallback]);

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
    if (voiceState === 'recording') {
      stopRecording();
    } else if (voiceState === 'idle') {
      startRecording();
    }
  }, [voiceState, startRecording, stopRecording]);

  return {
    isSupported,
    voiceState,
    elapsedSeconds,
    maxSeconds: MAX_VOICE_SECONDS,
    voiceError,
    toggleRecording,
    clearVoiceError: () => setVoiceError(null),
  };
}
