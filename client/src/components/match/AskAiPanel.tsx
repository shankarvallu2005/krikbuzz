import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { QUICK_QUESTIONS } from '../../constants';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function describeSpeechError(code: string): string | null {
  switch (code) {
    case 'aborted':
      return null;
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied. Allow mic access in your browser site settings and try again.';
    case 'audio-capture':
      return 'No working microphone was detected. Check your Windows Sound input device and try again.';
    case 'network':
      return 'Browser speech service could not be reached (common in Brave, offline mode, or with speech servers blocked). Try Chrome/Edge or type your question.';
    case 'language-not-supported':
      return 'Selected speech language is not supported on this device. Retrying with English (US).';
    default:
      return `Voice input failed (${code}). Please try again or type your question.`;
  }
}

/** Runs a brief read-only check on the default mic after a `no-speech` error to diagnose silent hardware/wrong device. */
async function diagnoseMicrophone(): Promise<string> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'No speech was detected. Please check your microphone and try again.';
  }
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const track = stream.getAudioTracks()[0];
    const label = track?.label ? `"${track.label}"` : 'your default microphone';
    if (!track || track.muted || !track.enabled) {
      return `No speech detected: ${label} appears muted. Unmute it in your headset or Windows Sound settings.`;
    }
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return `No speech detected on ${label}. Make sure it is selected as the default Input in Windows Sound settings.`;
    }
    audioCtx = new AudioCtx();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.frequencyBinCount);
    let peak = 0;
    const deadline = Date.now() + 650;
    while (Date.now() < deadline) {
      analyser.getByteTimeDomainData(samples);
      for (let i = 0; i < samples.length; i += 1) {
        const amp = Math.abs(samples[i] - 128);
        if (amp > peak) peak = amp;
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    if (peak <= 2) {
      return `No sound detected from ${label} (input level is 0%). Check your mic mute switch or change the default Input device in Chrome/Edge & Windows Sound settings.`;
    }
    return `Speech service returned no text from ${label}. Speak clearly in Chrome/Edge, or try typing your question.`;
  } catch (err) {
    const name = err instanceof DOMException ? err.name : 'Error';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Microphone permission is blocked. Allow mic access in your browser site settings.';
    }
    if (name === 'NotFoundError') {
      return 'No microphone found. Connect or enable an input device in Windows Sound settings.';
    }
    return 'No speech was detected. Check that your microphone is unmuted and selected as the default input.';
  } finally {
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
    }
    if (audioCtx) {
      void audioCtx.close().catch(() => {
        // Ignore close errors.
      });
    }
  }
}

interface AskAiPanelProps {
  question: string;
  onQuestionChange: (value: string) => void;
  onSubmitQuestion: (text: string) => void;
  asking: boolean;
  answer: string | null;
  error: string | null;
}

export function AskAiPanel({
  question,
  onQuestionChange,
  onSubmitQuestion,
  asking,
  answer,
  error,
}: AskAiPanelProps) {
  const [listening, setListening] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string>('Voice ready');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const submittedRef = useRef(false);
  const manualStopRef = useRef(false);
  const retriedLangRef = useRef(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceSupported = getSpeechRecognitionCtor() !== null;

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const cleanupRecognition = useCallback(() => {
    clearSilenceTimer();
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onstart = null;
    rec.onaudiostart = null;
    rec.onspeechstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    recognitionRef.current = null;
    try {
      rec.abort();
    } catch {
      // Ignore abort errors when recognition has already ended.
    }
  }, [clearSilenceTimer]);

  useEffect(() => {
    return () => {
      cleanupRecognition();
    };
  }, [cleanupRecognition]);

  const startRecognition = useCallback(
    (lang?: string) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setVoiceError('Voice input is not supported in this browser.');
        return;
      }

      cleanupRecognition();
      submittedRef.current = false;
      manualStopRef.current = false;

      const recognition = new Ctor();
      if (lang) recognition.lang = lang;
      // Keep listening continuously until the user pauses after speaking or taps stop,
      // avoiding premature `no-speech` timeouts on Windows/Bluetooth mics.
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let latestTranscript = '';

      const finalizeAndSubmit = (text: string) => {
        const cleaned = text.trim();
        if (!cleaned || submittedRef.current) return;
        submittedRef.current = true;
        clearSilenceTimer();
        setStatusLabel('Captured!');
        onQuestionChange(cleaned);
        onSubmitQuestion(cleaned);
        try {
          recognition.stop();
        } catch {
          // Ignore stop errors.
        }
      };

      recognition.onstart = () => {
        setListening(true);
        setStatusLabel('Listening… speak now');
      };

      recognition.onaudiostart = () => {
        setStatusLabel('Mic active… speak now');
      };

      recognition.onspeechstart = () => {
        setStatusLabel('Hearing speech…');
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) finalText += `${text} `;
          else interim += text;
        }
        const combined = `${finalText}${interim}`.trim();
        if (combined) {
          latestTranscript = combined;
          onQuestionChange(combined);
          clearSilenceTimer();
          // Auto-submit ~1.4s after speech stabilizes (or immediately once a final chunk arrives).
          silenceTimerRef.current = setTimeout(() => {
            finalizeAndSubmit(finalText.trim() || latestTranscript);
          }, finalText.trim() ? 700 : 1600);
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error ?? 'unknown';
        clearSilenceTimer();
        if (code === 'language-not-supported' && !retriedLangRef.current) {
          retriedLangRef.current = true;
          startRecognition('en-US');
          return;
        }
        if (code === 'no-speech' && !manualStopRef.current && !latestTranscript) {
          setStatusLabel('Checking mic…');
          setListening(false);
          void diagnoseMicrophone().then((msg) => {
            setVoiceError(msg);
            setStatusLabel('Voice ready');
          });
          return;
        }
        const message = describeSpeechError(code);
        if (message && !manualStopRef.current) {
          setVoiceError(message);
        }
        setListening(false);
        setStatusLabel('Voice ready');
      };

      recognition.onend = () => {
        clearSilenceTimer();
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        setListening(false);
        setStatusLabel('Voice ready');
        if (latestTranscript && !submittedRef.current && !manualStopRef.current) {
          finalizeAndSubmit(latestTranscript);
        }
      };

      recognitionRef.current = recognition;
      try {
        setListening(true);
        setStatusLabel('Starting mic…');
        // Start SpeechRecognition directly without a pre-flight getUserMedia/stop cycle,
        // which causes silent audio gaps on Windows Realtek and Bluetooth headsets.
        recognition.start();
      } catch (err) {
        recognitionRef.current = null;
        setListening(false);
        setStatusLabel('Voice ready');
        const msg = err instanceof Error ? err.message : 'could not start';
        setVoiceError(`Voice recognition could not start (${msg}). Please try again.`);
      }
    },
    [cleanupRecognition, clearSilenceTimer, onQuestionChange, onSubmitQuestion],
  );

  const toggleVoice = useCallback(() => {
    setVoiceError(null);
    retriedLangRef.current = false;

    if (!voiceSupported) {
      setVoiceError('Voice input is not supported in this browser.');
      return;
    }

    if (listening) {
      manualStopRef.current = true;
      clearSilenceTimer();
      try {
        recognitionRef.current?.stop();
      } catch {
        cleanupRecognition();
      }
      setListening(false);
      setStatusLabel('Voice ready');
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setVoiceError('Voice input requires HTTPS or http://localhost (insecure LAN URLs block the microphone).');
      return;
    }

    const preferredLang =
      typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
    startRecognition(preferredLang);
  }, [cleanupRecognition, clearSilenceTimer, listening, startRecognition, voiceSupported]);

  return (
    <section className="kb-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">
          Ask AI About This Match
        </h2>
        {voiceSupported && (
          <span
            aria-live="polite"
            className={`text-[12px] font-medium ${listening ? 'text-red-600 dark:text-red-400' : 'text-muted'}`}
          >
            {statusLabel}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              onQuestionChange(q);
              onSubmitQuestion(q);
            }}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) onSubmitQuestion(question.trim());
        }}
        className="mt-4 flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="Ask about score, run rate, top scorer..."
          className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-[15px] text-ink outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            disabled={!voiceSupported || asking}
            aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
            aria-pressed={listening}
            title={voiceSupported ? (listening ? 'Stop listening' : 'Ask by voice') : 'Voice input not supported in this browser'}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-3 text-[14px] font-semibold transition ${
              listening
                ? 'border-red-500 bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                : 'border-slate-200 bg-slate-50 text-ink hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="submit"
            disabled={asking}
            className="min-h-[44px] flex-1 rounded-xl bg-brand px-5 text-[14px] font-bold text-white hover:opacity-90 disabled:opacity-60 sm:flex-none"
          >
            {asking ? 'Thinking...' : 'Ask'}
          </button>
        </div>
      </form>

      {voiceError && (
        <p role="alert" className="mt-2 text-[13px] text-amber-700 dark:text-amber-400">
          {voiceError}
        </p>
      )}
      {answer && (
        <p
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[15px] text-ink dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
        >
          {answer}
        </p>
      )}
      {error && <p className="mt-3 text-[14px] text-red-600 dark:text-red-400">{error}</p>}
    </section>
  );
}
