import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Send, X, Volume2, RotateCcw, AlertCircle, Sparkles } from 'lucide-react';
import { transcribeVoiceInput } from '../../services/aiAssistantService';

function getRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function describeRecognitionError(errCode, isBn) {
  switch (errCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return isBn
        ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি। ব্রাউজার সেটিংস থেকে মাইক্রোফোন Allow করে আবার চেষ্টা করুন।'
        : 'Microphone permission was denied. Allow microphone access in your browser settings and retry.';
    case 'audio-capture':
      return isBn
        ? 'কোনো মাইক্রোফোন পাওয়া যায়নি। মাইক্রোফোন সংযুক্ত আছে কি না পরীক্ষা করুন।'
        : 'No working microphone was detected on this device.';
    case 'language-not-supported':
      return isBn
        ? 'এই ব্রাউজারে বাংলা ভয়েস রিকগনিশন (bn-BD) সমর্থিত নয়। English মোডে চেষ্টা করুন অথবা টাইপ করুন।'
        : 'Bangla speech recognition (bn-BD) is not supported by this browser. Try English mode or type your question.';
    case 'network':
      return isBn
        ? 'স্পিচ রিকগনিশন সার্ভারে নেটওয়ার্ক সংযোগ পাওয়া যায়নি। আবার চেষ্টা করুন অথবা টাইপ করুন।'
        : 'Speech recognition network error (browser cloud ASR unreachable). Retry or type your question.';
    case 'no-speech':
      return isBn
        ? 'কোনো কথা শনাক্ত করা যায়নি। মাইক্রোফোনের কাছে পরিষ্কারভাবে বলুন এবং আবার চেষ্টা করুন।'
        : 'No speech was detected. Speak clearly near the microphone and try again.';
    default:
      return isBn
        ? `ভয়েস ইনপুট পাওয়া যায়নি (${errCode || 'unavailable'})। আবার চেষ্টা করুন অথবা টাইপ করুন।`
        : `Voice recognition unavailable (${errCode || 'error'}). Retry or type your question.`;
  }
}

/**
 * Interactive Voice Input Controller for Meku (Bangla bn-BD & English en-US).
 *
 * Implements sequential turn-based voice conversation (listen -> transcribe -> send -> reply -> speak).
 * Never silently fabricates a fake transcript when mic permission is denied or ASR fails —
 * instead surfaces honest error messages with Retry, Language Switch, and an explicit opt-in sample button.
 */
export default function AiVoiceRecorder({
  language = 'bn',
  autoSend = true,
  onSendTranscript,
  onCancel,
  onListeningStateChange,
  onVoiceError,
}) {
  const [voiceLang, setVoiceLang] = useState(language === 'bn' ? 'bn' : 'en');
  const [status, setStatus] = useState('idle'); // 'idle' | 'listening' | 'captured' | 'error' | 'unsupported'
  const [transcript, setTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isDemoSample, setIsDemoSample] = useState(false);

  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const sampleCounterRef = useRef(0);
  const finalizedRef = useRef(false);
  const startedOnceRef = useRef(false);

  const isBn = voiceLang === 'bn';

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    onListeningStateChange?.(status === 'listening');
  }, [status, onListeningStateChange]);

  const stopRecognition = useCallback(() => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore cleanup error
    }
    recognitionRef.current = null;
  }, []);

  const startListening = useCallback((langOverride) => {
    const activeLang = langOverride || voiceLang;
    const activeIsBn = activeLang === 'bn';
    stopRecognition();
    finalizedRef.current = false;
    setErrorMessage('');
    setIsDemoSample(false);
    setTranscript('');
    transcriptRef.current = '';

    const SpeechRec = getRecognitionCtor();
    if (!SpeechRec) {
      const msg = activeIsBn
        ? 'এই ব্রাউজারে Web Speech API (ভয়েস ইনপুট) সমর্থিত নয়। Chrome/Edge ব্যবহার করুন অথবা নিচে টাইপ করুন।'
        : 'Browser Web Speech recognition is not supported here. Use Chrome/Edge or type your question below.';
      setStatus('unsupported');
      setErrorMessage(msg);
      onVoiceError?.(msg);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.lang = activeIsBn ? 'bn-BD' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setStatus('listening');
        setErrorMessage('');
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += chunk;
          } else {
            interim += chunk;
          }
        }
        const combined = (finalText || interim).trim();
        if (combined) {
          transcriptRef.current = combined;
          setTranscript(combined);
        }

        if (finalText.trim() && !finalizedRef.current) {
          finalizedRef.current = true;
          const clean = finalText.trim();
          setStatus('captured');
          if (autoSend) {
            onSendTranscript?.(clean, { source: 'web-speech-api', lang: recognition.lang });
          }
        }
      };

      recognition.onerror = (event) => {
        const errCode = event?.error || 'unknown';
        // Ignore harmless aborted errors caused by user stopping/restarting
        if (errCode === 'aborted') return;
        const msg = describeRecognitionError(errCode, activeIsBn);
        setStatus('error');
        setErrorMessage(msg);
        onVoiceError?.(msg);
      };

      recognition.onend = () => {
        // Use transcriptRef (NEVER stale state!) to decide whether real speech was captured
        const captured = transcriptRef.current.trim();
        if (!finalizedRef.current) {
          if (captured) {
            finalizedRef.current = true;
            setStatus('captured');
            if (autoSend) {
              onSendTranscript?.(captured, { source: 'web-speech-api', lang: activeIsBn ? 'bn-BD' : 'en-US' });
            }
          } else {
            setStatus((prev) => (prev === 'listening' ? 'error' : prev));
            setErrorMessage((prev) => prev || describeRecognitionError('no-speech', activeIsBn));
          }
        }
      };

      recognition.start();
    } catch (err) {
      const msg = describeRecognitionError(err?.name || 'start-failed', activeIsBn);
      setStatus('error');
      setErrorMessage(msg);
      onVoiceError?.(msg);
    }
  }, [voiceLang, autoSend, onSendTranscript, onVoiceError, stopRecognition]);

  // Start listening cleanly on mount (user just pressed the Mic button)
  useEffect(() => {
    if (!startedOnceRef.current) {
      startedOnceRef.current = true;
      startListening(voiceLang);
    }
    return () => {
      stopRecognition();
      onListeningStateChange?.(false);
    };
  }, []);

  const handleStopCapture = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      stopRecognition();
    }
    const captured = transcriptRef.current.trim();
    if (captured) {
      finalizedRef.current = true;
      setStatus('captured');
    } else {
      setStatus('idle');
    }
  };

  const handleSwitchLanguage = (nextLang) => {
    setVoiceLang(nextLang);
    startListening(nextLang);
  };

  const handleTryExplicitSample = async () => {
    stopRecognition();
    const res = await transcribeVoiceInput({
      language: voiceLang,
      sampleIndex: sampleCounterRef.current++,
    });
    transcriptRef.current = res.transcript;
    setTranscript(res.transcript);
    setIsDemoSample(true);
    setErrorMessage('');
    setStatus('captured');
  };

  const handleSend = () => {
    const clean = transcript.trim();
    if (!clean) return;
    stopRecognition();
    onSendTranscript?.(clean, {
      source: isDemoSample ? 'sample-voice-button' : 'web-speech-api',
      lang: isBn ? 'bn-BD' : 'en-US',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.22 }}
      data-testid="meku-voice-panel"
      className="rounded-2xl bg-[#14213D] border border-[#C92A2A]/50 p-4 text-white shadow-lg space-y-3"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
              status === 'listening'
                ? 'bg-[#C92A2A]/25 border-[#C92A2A] text-[#C92A2A]'
                : 'bg-[#252D3A] border-[#AEBBCB]/30 text-[#C5A46D]'
            }`}
          >
            {status === 'listening' ? <Mic className="w-4 h-4 animate-pulse" /> : <Volume2 className="w-4 h-4" />}
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs font-heading font-bold text-white">
                {status === 'listening'
                  ? (isBn ? 'মেকু শুনছে — পরিষ্কারভাবে বলুন...' : 'Meku is Listening — Speak Now...')
                  : status === 'captured'
                    ? (isDemoSample ? 'Sample Query Ready (Not Live Mic)' : (isBn ? 'কথা টেক্সটে রূপান্তর হয়েছে' : 'Speech Transcribed'))
                    : (isBn ? 'ভয়েস ইনপুট প্রস্তুত' : 'Voice Input Ready')}
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[9px] font-mono uppercase ${
                  status === 'listening'
                    ? 'bg-[#C92A2A]/30 border-[#C92A2A] text-white'
                    : status === 'error' || status === 'unsupported'
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-[#252D3A] border-[#AEBBCB]/25 text-[#C5A46D]'
                }`}
              >
                {status === 'listening'
                  ? `MIC LIVE · ${isBn ? 'bn-BD' : 'en-US'}`
                  : status === 'error'
                    ? 'ASR ERROR'
                    : status === 'unsupported'
                      ? 'NO BROWSER ASR'
                      : isDemoSample
                        ? 'SAMPLE TEXT'
                        : 'SEQUENTIAL VOICE'}
              </span>
            </div>
            <p className="text-[10px] text-[#AEBBCB]">
              {isBn
                ? 'Sequential voice: শুনবে → টেক্সট করবে → উত্তর দেবে → পড়ে শোনাবে'
                : 'Sequential voice: listen → transcribe → reply → speak aloud'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSwitchLanguage('bn')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              voiceLang === 'bn' ? 'bg-[#C92A2A] text-white' : 'bg-[#252D3A] text-[#AEBBCB] hover:text-white'
            }`}
          >
            বাংলা (bn-BD)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchLanguage('en')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              voiceLang === 'en' ? 'bg-[#C92A2A] text-white' : 'bg-[#252D3A] text-[#AEBBCB] hover:text-white'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Honest Error Notice (No silent fallback!) */}
      {(status === 'error' || status === 'unsupported') && errorMessage && (
        <div
          data-testid="meku-voice-error"
          className="px-3 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-[11px] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <p>{errorMessage}</p>
            <div className="flex flex-wrap gap-2">
              {status !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => startListening(voiceLang)}
                  className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 font-bold text-[10px]"
                >
                  {isBn ? 'আবার চেষ্টা করুন' : 'Retry Mic'}
                </button>
              )}
              {voiceLang === 'bn' && (
                <button
                  type="button"
                  onClick={() => handleSwitchLanguage('en')}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-[10px]"
                >
                  Switch to English ASR
                </button>
              )}
              <button
                type="button"
                onClick={handleTryExplicitSample}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#252D3A] hover:bg-[#323C4D] text-[#C5A46D] font-semibold text-[10px] border border-[#C5A46D]/30"
              >
                <Sparkles className="w-3 h-3" />
                {isBn ? 'উদাহরণ ভয়েস টেক্সট ব্যবহার করুন' : 'Insert Sample Query'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Animated Listening Waveform + Live Interim Transcript */}
      {status === 'listening' && (
        <div className="space-y-2">
          <div className="py-3 px-4 rounded-xl bg-[#0E172B] border border-[#252D3A] flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 h-6">
              {[0.4, 0.9, 0.6, 1.0, 0.5, 0.85, 0.45, 0.95, 0.6].map((peak, i) => (
                <motion.span
                  key={i}
                  animate={{ scaleY: [0.3, peak, 0.3] }}
                  transition={{
                    duration: 0.72,
                    repeat: Infinity,
                    delay: i * 0.08,
                    ease: 'easeInOut',
                  }}
                  className="w-1.5 h-5 rounded-full bg-gradient-to-t from-[#C92A2A] to-[#C5A46D] origin-center"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleStopCapture}
              className="text-xs font-semibold text-white flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] transition-colors"
            >
              <MicOff className="w-3.5 h-3.5" />
              <span>{isBn ? 'থামান' : 'Stop'}</span>
            </button>
          </div>

          {transcript && (
            <div className="px-3 py-2 rounded-xl bg-[#0E172B]/80 border border-[#C5A46D]/30 text-xs text-[#F3F5F8]">
              <span className="text-[10px] font-mono text-[#C5A46D] uppercase block mb-0.5">Live Transcript:</span>
              {transcript}
            </div>
          )}
        </div>
      )}

      {/* Editable Transcription Preview */}
      {status !== 'listening' && (
        <div className="space-y-2.5">
          <textarea
            rows={2}
            value={transcript}
            onChange={(e) => {
              setTranscript(e.target.value);
              if (e.target.value.trim() && status === 'idle') setStatus('captured');
            }}
            placeholder={
              isBn
                ? 'ট্রান্সক্রাইবড প্রশ্ন এখানে দেখুন বা সরাসরি লিখুন...'
                : 'Review transcribed query here or type manually...'
            }
            className="w-full rounded-xl bg-[#0E172B] border border-[#AEBBCB]/30 focus:border-[#C92A2A] p-3 text-xs text-white placeholder:text-[#AEBBCB]/60 focus:outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => startListening(voiceLang)}
              className="px-3 py-1.5 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] text-[#AEBBCB] hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'আবার বলুন' : 'Speak Again'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopRecognition();
                  onCancel?.();
                }}
                className="px-3 py-1.5 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] text-[#AEBBCB] hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>

              <button
                type="button"
                disabled={!transcript.trim()}
                onClick={handleSend}
                className="px-4 py-1.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isBn ? 'পাঠান' : 'Send Query'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
