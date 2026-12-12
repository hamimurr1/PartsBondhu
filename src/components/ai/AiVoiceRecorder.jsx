import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Send, X, Volume2, RotateCcw, AlertCircle } from 'lucide-react';
import { transcribeVoiceInput } from '../../services/aiAssistantService';

/**
 * Interactive Voice Input UI for Partsy (Bangla & English).
 * Attempts real browser SpeechRecognition first; automatically falls back to
 * simulated demo voice capture if microphone access is denied or unsupported.
 */
export default function AiVoiceRecorder({ language = 'bn', onSendTranscript, onCancel, onListeningStateChange }) {
  const [voiceLang, setVoiceLang] = useState(language === 'bn' ? 'bn' : 'en');
  const [isRecording, setIsRecording] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [micMode, setMicMode] = useState('checking'); // 'live' | 'fallback' | 'checking'
  const [fallbackNotice, setFallbackNotice] = useState('');
  const sampleCounterRef = useRef(0);
  const recognitionRef = useRef(null);

  useEffect(() => {
    onListeningStateChange?.(isRecording);
    return () => onListeningStateChange?.(false);
  }, [isRecording, onListeningStateChange]);

  const runDemoFallback = async (reasonMsg) => {
    setMicMode('fallback');
    setFallbackNotice(reasonMsg);
    const res = await transcribeVoiceInput({
      language: voiceLang,
      sampleIndex: sampleCounterRef.current++,
    });
    setTranscript(res.transcript);
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isRecording) return;

    let cancelled = false;
    let fallbackTimer = null;

    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRec) {
      fallbackTimer = setTimeout(() => {
        if (!cancelled) {
          runDemoFallback('Browser SpeechRecognition unsupported — using Demo Voice UI sample');
        }
      }, 1500);
      return () => {
        cancelled = true;
        clearTimeout(fallbackTimer);
      };
    }

    try {
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.lang = voiceLang === 'bn' ? 'bn-BD' : 'en-US';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      setMicMode('live');
      setFallbackNotice('');

      recognition.onresult = (event) => {
        if (cancelled) return;
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
        }
        setTranscript(combined);
        if (event.results[event.results.length - 1]?.isFinal) {
          setIsRecording(false);
        }
      };

      recognition.onerror = (event) => {
        if (cancelled) return;
        const errCode = event?.error || 'unavailable';
        const reason =
          errCode === 'not-allowed' || errCode === 'service-not-allowed'
            ? 'Microphone permission denied — switched cleanly to Demo Voice UI fallback'
            : `Microphone ${errCode} — switched to Demo Voice UI fallback`;
        runDemoFallback(reason);
      };

      recognition.start();

      // Safety fallback if mic stays silent / unpermitted in headless session
      fallbackTimer = setTimeout(() => {
        if (!cancelled && !transcript) {
          try {
            recognition.stop();
          } catch {
            // ignore
          }
          runDemoFallback('No live audio detected — using Demo Voice UI transcription preview');
        }
      }, 2800);
    } catch {
      fallbackTimer = setTimeout(() => {
        if (!cancelled) {
          runDemoFallback('Microphone unavailable — using Demo Voice UI fallback');
        }
      }, 1500);
    }

    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, [isRecording, voiceLang]);

  const handleSend = () => {
    if (!transcript.trim()) return;
    onSendTranscript(transcript.trim());
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl bg-[#14213D] border border-[#C92A2A]/45 p-4 text-white shadow-lg space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
            isRecording
              ? 'bg-[#C92A2A]/25 border-[#C92A2A] text-[#C92A2A]'
              : 'bg-[#252D3A] border-[#AEBBCB]/30 text-[#AEBBCB]'
          }`}>
            {isRecording ? <Mic className="w-4 h-4 animate-pulse" /> : <Volume2 className="w-4 h-4" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-heading font-bold text-white">
                {isRecording
                  ? (voiceLang === 'bn' ? 'মেকু শুনছে — কথা বলুন...' : 'Meku is Listening...')
                  : 'Voice Transcription Preview'}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#252D3A] border border-[#AEBBCB]/25 text-[10px] font-mono text-[#C5A46D]">
                {micMode === 'live' ? 'MIC ACTIVE' : 'DEMO VOICE FALLBACK'}
              </span>
            </div>
            <p className="text-[11px] text-[#AEBBCB]">
              Supports Bangla (bn-BD) & English (en-US) with safe fallback
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setVoiceLang('bn'); setTranscript(''); setIsRecording(true); }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              voiceLang === 'bn' ? 'bg-[#C92A2A] text-white' : 'bg-[#252D3A] text-[#AEBBCB] hover:text-white'
            }`}
          >
            বাংলা
          </button>
          <button
            type="button"
            onClick={() => { setVoiceLang('en'); setTranscript(''); setIsRecording(true); }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              voiceLang === 'en' ? 'bg-[#C92A2A] text-white' : 'bg-[#252D3A] text-[#AEBBCB] hover:text-white'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Permission / Browser Fallback Notice */}
      {fallbackNotice && (
        <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{fallbackNotice}</span>
        </div>
      )}

      {/* Animated Listening Waveform */}
      {isRecording && (
        <div className="py-3 px-4 rounded-xl bg-[#0E172B] border border-[#252D3A] flex items-center justify-between">
          <div className="flex items-center gap-1.5 h-6">
            {[0.4, 0.9, 0.6, 1.0, 0.5, 0.85, 0.45, 0.95, 0.6].map((peak, i) => (
              <motion.span
                key={i}
                animate={{ scaleY: [0.3, peak, 0.3] }}
                transition={{
                  duration: 0.75,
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
            onClick={() => setIsRecording(false)}
            className="text-xs font-semibold text-[#AEBBCB] hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#252D3A]"
          >
            <MicOff className="w-3.5 h-3.5 text-[#C92A2A]" />
            <span>Stop</span>
          </button>
        </div>
      )}

      {/* Editable Transcription Preview */}
      {!isRecording && (
        <div className="space-y-2.5">
          <textarea
            rows={2}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Edit transcribed voice query before sending..."
            className="w-full rounded-xl bg-[#0E172B] border border-[#AEBBCB]/30 focus:border-[#C92A2A] p-3 text-xs text-white placeholder:text-[#AEBBCB]/60 focus:outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => { setTranscript(''); setIsRecording(true); }}
              className="px-3 py-1.5 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] text-[#AEBBCB] hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Voice</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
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
                <span>Send Query</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
