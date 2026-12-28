import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send, Mic, ImagePlus, Plus, Trash2, ShieldCheck, Wrench,
  MessageSquare, Globe, ArrowRight, AlertCircle, Car, History,
  X, Volume2, VolumeX, Square, Server, RotateCcw
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import MekuCharacter, { MEKU_STATES } from '../../components/ai/MekuCharacter';
import AiProductCard from '../../components/ai/AiProductCard';
import AiVoiceRecorder from '../../components/ai/AiVoiceRecorder';
import AiImageUploadPanel from '../../components/ai/AiImageUploadPanel';
import { useMarketplace } from '../../context/MarketplaceContext';
import {
  AI_BACKEND_CAPABILITIES,
  AI_SUGGESTED_PROMPTS,
  EMPTY_INQUIRY,
  sendAssistantMessage,
  identifyPartFromImage,
  speakWithMeku,
  stopMekuSpeech,
  isSpeechSynthesisSupported,
  getAvailableVoiceReport,
  fetchBackendVoiceMetadata,
  VOICE_PROVIDER_CONFIG,
} from '../../services/aiAssistantService';

const STORAGE_KEY = 'partsbondhu_meku_sessions_v1';

const createInitialSession = (idSuffix = Date.now()) => ({
  id: `chat-${idSuffix}`,
  title: 'মেকুর সাথে পার্টস পরামর্শ',
  updatedAt: 'এইমাত্র',
  inquiryState: { ...EMPTY_INQUIRY },
  vehicleContext: { brand: '', model: '', year: '' },
  messages: [
    {
      id: `welcome-${idSuffix}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'greeting',
      textBn:
        'আসসালামু আলাইকুম! আমি **মেকু (Meku)** — PartsBondhu-এর বাংলা/ইংরেজি অটোমোটিভ AI অ্যাসিস্ট্যান্ট। গাড়ি বা বাইকের যেকোনো সমস্যা (যেমন স্টার্ট না নেওয়া, ইঞ্জিন গরম, ব্রেক বা চেইন শব্দ), স্পেয়ার পার্টস বা নিকটবর্তী গ্যারেজ খুঁজতে জিজ্ঞাসা করুন।',
      textEn:
        "Hello! I'm **Meku**, your PartsBondhu automotive troubleshooting assistant. Ask me about car or motorcycle issues (won't start, overheating, brake/chain noise), spare parts compatibility, or nearby garages and mechanics.",
      quickReplies: [
        'Amar gari start hocche na.',
        'গাড়ি গরম হয়ে যাচ্ছে।',
        'My bike is making noise near the chain.',
        'Amar car er jonno brake pad lagbe.',
      ],
      recommendedProducts: [],
      suggestedActions: [],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ],
});

function FormattedMessageBody({ text }) {
  if (!text) return null;
  return (
    <div className="space-y-1.5 leading-relaxed">
      {text.split('\n').map((line, lineIdx) => {
        if (!line.trim()) return <div key={lineIdx} className="h-1" />;
        const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
        return (
          <p key={lineIdx} className="text-[13px] sm:text-sm">
            {segments.map((seg, i) => {
              if (seg.startsWith('**') && seg.endsWith('**')) {
                return <strong key={i} className="font-bold">{seg.slice(2, -2)}</strong>;
              }
              if (seg.startsWith('*') && seg.endsWith('*')) {
                return <em key={i} className="italic opacity-90">{seg.slice(1, -1)}</em>;
              }
              if (seg.startsWith('`') && seg.endsWith('`')) {
                return (
                  <code
                    key={i}
                    className="px-1.5 py-0.5 mx-0.5 rounded bg-[#F3F5F8] text-[#C92A2A] font-mono text-[12px] border border-[#AEBBCB]/40"
                  >
                    {seg.slice(1, -1)}
                  </code>
                );
              }
              return <span key={i}>{seg}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function AiAssistantPage() {
  const [searchParams] = useSearchParams();
  const { products, catalogSource } = useMarketplace();

  // Default language for Meku is Bangla ('bn') per Part 2 requirement
  const [mekuLang, setMekuLang] = useState('bn');

  // Persistent Conversation Sessions in LocalStorage
  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [createInitialSession('initial')];
  });

  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id);
  const [mekuState, setMekuState] = useState('greeting'); // idle | greeting | listening | thinking | searching | success | not-found | speaking
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [isAudioSpeaking, setIsAudioSpeaking] = useState(false);
  const [voiceReport, setVoiceReport] = useState(() => getAvailableVoiceReport());
  const [lastVoiceNote, setLastVoiceNote] = useState('');

  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [showImagePanel, setShowImagePanel] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [imageNotes, setImageNotes] = useState('');
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const cancelSpeechRef = useRef(() => {});
  const idleTimerRef = useRef(null);
  const initialParamHandledRef = useRef(false);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const latestAiMessage = [...(activeSession?.messages || [])].reverse().find((m) => m.sender === 'ai');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore quota overflow
    }
  }, [sessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeSession?.messages?.length, isThinking]);

  // Inspect installed Web Speech API voices + live backend edge-neural male voices
  useEffect(() => {
    const updateVoices = () => setVoiceReport(getAvailableVoiceReport());
    updateVoices();
    fetchBackendVoiceMetadata().then((report) => setVoiceReport(report));
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', updateVoices);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', updateVoices);
    }
    return undefined;
  }, []);

  // Initial Greeting wave -> settle cleanly to idle
  useEffect(() => {
    const t = setTimeout(() => {
      setMekuState((cur) => (cur === 'greeting' ? 'idle' : cur));
    }, 3400);
    return () => {
      clearTimeout(t);
      clearTimeout(idleTimerRef.current);
      stopMekuSpeech();
    };
  }, []);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q && !initialParamHandledRef.current) {
      initialParamHandledRef.current = true;
      handleSendText(q);
    }
  }, [searchParams]);

  const scheduleReturnToIdle = (delayMs = 5000) => {
    clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setMekuState((cur) => (cur === 'success' || cur === 'not-found' || cur === 'speaking' ? 'idle' : cur));
    }, delayMs);
  };

  const interruptMekuSpeech = () => {
    cancelSpeechRef.current?.();
    stopMekuSpeech();
    setIsAudioSpeaking(false);
    if (mekuState === 'speaking') {
      setMekuState('idle');
    }
  };

  const triggerSpeechAndOutcome = (reply, isBn) => {
    const spokenText = isBn
      ? (reply.spokenTextBn || reply.textBn || reply.textEn || reply.text)
      : (reply.spokenTextEn || reply.textEn || reply.textBn || reply.text);
    const targetOutcome =
      reply.outcomeState === 'success'
        ? 'success'
        : reply.outcomeState === 'not-found'
          ? 'not-found'
          : 'idle';

    if (!speechEnabled) {
      setMekuState(targetOutcome);
      scheduleReturnToIdle(6500);
      return;
    }

    cancelSpeechRef.current = speakWithMeku({
      text: spokenText,
      isBangla: isBn,
      onStart: ({ hasAudio, voiceId, lang }) => {
        if (hasAudio) {
          setIsAudioSpeaking(true);
          setMekuState('speaking');
          setLastVoiceNote(voiceId ? `Speaking: ${voiceId} (${lang || (isBn ? 'bn-BD' : 'en')})` : 'Speaking...');
        }
      },
      onEnd: ({ reason } = {}) => {
        setIsAudioSpeaking(false);
        if (reason === 'autoplay-blocked') {
          setLastVoiceNote(
            isBn
              ? 'ব্রাউজার অটোপ্লে ব্লক করেছে — মেকুর উত্তর শুনতে Replay বাটনে ক্লিক করুন।'
              : 'Browser blocked autoplay audio — tap Replay to hear Meku speak.'
          );
        } else if (reason === 'only-bn-in-available-not-bd' || reason === 'no-bn-bd-voice-installed') {
          setLastVoiceNote(
            isBn
              ? 'ব্রাউজারে bn-BD বাংলা ভয়েস নেই — ব্যাকএন্ড bn-BD-PradeepNeural সংযুক্ত না থাকলে টেক্সট মোড চলবে।'
              : 'No bn-BD OS voice installed — configure backend bn-BD-PradeepNeural TTS.'
          );
        } else if (reason === 'interrupted') {
          setLastVoiceNote(isBn ? 'ভয়েস থামানো হয়েছে।' : 'Speech stopped.');
        }
        setMekuState(targetOutcome);
        scheduleReturnToIdle(6500);
      },
    });
  };

  const handleReplayResponse = () => {
    if (!latestAiMessage) return;
    interruptMekuSpeech();
    const isBn = mekuLang === 'bn' && Boolean(latestAiMessage.textBn || latestAiMessage.spokenTextBn);
    const text = isBn
      ? (latestAiMessage.spokenTextBn || latestAiMessage.textBn)
      : (latestAiMessage.spokenTextEn || latestAiMessage.textEn || latestAiMessage.text);
    cancelSpeechRef.current = speakWithMeku({
      text,
      isBangla: isBn,
      onStart: ({ hasAudio, voiceId, lang }) => {
        if (hasAudio) {
          setIsAudioSpeaking(true);
          setMekuState('speaking');
          setLastVoiceNote(voiceId ? `Playing: ${voiceId} (${lang || (isBn ? 'bn-BD' : 'en')})` : 'Playing...');
        }
      },
      onEnd: ({ reason, hasAudio } = {}) => {
        setIsAudioSpeaking(false);
        if (reason === 'autoplay-blocked') {
          setLastVoiceNote(
            mekuLang === 'bn'
              ? 'অডিও প্লে করতে আবার Replay চাপুন।'
              : 'Tap Replay again to allow browser audio playback.'
          );
        } else if (!hasAudio && (reason === 'only-bn-in-available-not-bd' || reason === 'no-bn-bd-voice-installed')) {
          setLastVoiceNote(
            mekuLang === 'bn'
              ? 'ব্রাউজারে bn-BD বাংলা ভয়েস নেই — ব্যাকএন্ড bn-BD-PradeepNeural সার্ভার চালু করুন।'
              : 'No bn-BD voice available — ensure backend edge-neural TTS server is running.'
          );
        }
        setMekuState('idle');
      },
    });
  };

  const updateActiveSession = (updater) => {
    setSessions((prev) =>
      prev.map((sess) => (sess.id === activeSession.id ? updater(sess) : sess))
    );
  };

  const handleNewChat = () => {
    interruptMekuSpeech();
    const fresh = createInitialSession(Date.now());
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setMekuState('greeting');
    setIsHistoryDrawerOpen(false);
    setTimeout(() => setMekuState((c) => (c === 'greeting' ? 'idle' : c)), 3200);
  };

  const handleDeleteSession = (e, idToDelete) => {
    e.stopPropagation();
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== idToDelete);
      if (remaining.length === 0) {
        const fresh = createInitialSession(Date.now());
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (idToDelete === activeSessionId) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleVehicleChange = (field, value) => {
    updateActiveSession((sess) => ({
      ...sess,
      vehicleContext: { ...sess.vehicleContext, [field]: value },
    }));
  };

  const handleSendText = async (overrideText) => {
    const raw = (overrideText !== undefined ? overrideText : inputText).trim();
    if (!raw || isThinking) return;

    interruptMekuSpeech();
    clearTimeout(idleTimerRef.current);

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: raw,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextTitle =
      activeSession.messages.length <= 1 ? raw.slice(0, 38) + (raw.length > 38 ? '...' : '') : activeSession.title;

    updateActiveSession((sess) => ({
      ...sess,
      title: nextTitle,
      updatedAt: mekuLang === 'bn' ? 'এইমাত্র' : 'Just now',
      messages: [...sess.messages, userMsg],
    }));

    setInputText('');
    setShowVoicePanel(false);
    setIsThinking(true);
    setMekuState('thinking');

    // Brief transition from thinking -> searching when looking up parts
    const searchTimer = setTimeout(() => {
      setMekuState((cur) => (cur === 'thinking' ? 'searching' : cur));
    }, 300);

    const reply = await sendAssistantMessage({
      message: raw,
      inquiryState: activeSession.inquiryState || EMPTY_INQUIRY,
      vehicleContext: activeSession.vehicleContext || {},
      language: mekuLang,
      products,
      conversationHistory: (activeSession.messages || []).slice(-10).map((m) => ({
        sender: m.sender,
        text: m.sender === 'user' ? m.text : (mekuLang === 'bn' ? (m.textBn || m.textEn) : (m.textEn || m.textBn)),
      })),
    });

    clearTimeout(searchTimer);

    updateActiveSession((sess) => ({
      ...sess,
      inquiryState: reply.updatedInquiry || sess.inquiryState,
      messages: [...sess.messages, reply],
    }));
    setIsThinking(false);

    const isBn = mekuLang === 'bn';
    triggerSpeechAndOutcome(reply, isBn);
  };

  const handleSendImageIdentify = async () => {
    if (!uploadedImage || isThinking) return;
    interruptMekuSpeech();
    clearTimeout(idleTimerRef.current);

    const userMsg = {
      id: `user-img-${Date.now()}`,
      sender: 'user',
      text: imageNotes.trim() || (mekuLang === 'bn' ? `ছবি দেখে পার্টস চিনতে চাই (${uploadedImage.fileName})` : `Identify part from uploaded photo (${uploadedImage.fileName})`),
      attachedImage: uploadedImage.previewUrl,
      attachedFileName: uploadedImage.fileName,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    updateActiveSession((sess) => ({
      ...sess,
      title: sess.messages.length <= 1 ? `Visual ID: ${uploadedImage.fileName.slice(0, 22)}` : sess.title,
      updatedAt: mekuLang === 'bn' ? 'এইমাত্র' : 'Just now',
      messages: [...sess.messages, userMsg],
    }));

    const imgFile = uploadedImage.fileName;
    const rawFileObj = uploadedImage.file || null;
    const notesSnap = imageNotes;

    setUploadedImage(null);
    setImageNotes('');
    setShowImagePanel(false);
    setIsThinking(true);
    setMekuState('searching');

    const reply = await identifyPartFromImage({
      file: rawFileObj,
      fileName: imgFile,
      notes: notesSnap,
      language: mekuLang,
      products,
    });

    updateActiveSession((sess) => ({
      ...sess,
      messages: [...sess.messages, reply],
    }));
    setIsThinking(false);
    triggerSpeechAndOutcome(reply, mekuLang === 'bn');
  };

  const mekuBubbleText =
    mekuState === 'searching' || mekuState === 'thinking'
      ? (mekuLang === 'bn' ? 'একটু অপেক্ষা করুন, আপনার গাড়ির সমস্যা ও ডাটাবেজ তথ্য যাচাই করছি...' : 'Analyzing your vehicle symptom and checking PartsBondhu data...')
      : mekuState === 'listening'
        ? (mekuLang === 'bn' ? 'আমি শুনছি! আপনার গাড়ি বা বাইকের সমস্যা বা প্রয়োজনীয় পার্টস সম্পর্কে বলুন...' : 'Listening! Describe your vehicle issue or part need...')
        : (mekuLang === 'bn' && latestAiMessage?.spokenTextBn
            ? latestAiMessage.spokenTextBn
            : mekuLang === 'bn' && latestAiMessage?.textBn
              ? latestAiMessage.textBn
              : latestAiMessage?.spokenTextEn || latestAiMessage?.textEn || "Hello! I'm Meku, your PartsBondhu automotive assistant.");

  const stateMeta = MEKU_STATES[mekuState] || MEKU_STATES.idle;
  const activeInquiry = activeSession.inquiryState || EMPTY_INQUIRY;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4 font-sans">
      <Breadcrumbs items={[{ label: mekuLang === 'bn' ? 'মেকু AI মেকানিক' : 'Meku AI Mechanic' }]} />

      {/* CHARACTER-FOCUSED MEKU WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* =====================================================================
            LEFT / TOP COLUMN: MEKU AI MECHANIC STAGE + CONNECTED SPEECH BUBBLE
           ===================================================================== */}
        <section className="lg:col-span-5 xl:col-span-4 rounded-3xl overflow-hidden bg-gradient-to-b from-[#14213D] via-[#101B33] to-[#0B1222] border border-[#AEBBCB]/25 shadow-2xl text-white p-4 sm:p-6 space-y-3.5 relative">
          <div className="absolute inset-0 tech-grid-dark opacity-30 pointer-events-none" />
          <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#C92A2A]/15 blur-3xl pointer-events-none" />

          {/* Header Identity Badge + Live State */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-[#252D3A]/90 border border-[#C5A46D]/40 text-[#C5A46D] text-[11px] font-mono font-bold tracking-wider">
                মেকু (MEKU) · AI MECHANIC
              </span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${stateMeta.badgeClass}`}>
                {mekuLang === 'bn' ? stateMeta.labelBn : stateMeta.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {isAudioSpeaking && (
                <button
                  type="button"
                  onClick={interruptMekuSpeech}
                  className="px-2 py-1 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-[10px] font-semibold flex items-center gap-1 transition-colors"
                  title="Stop Audio"
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleReplayResponse}
                disabled={!speechEnabled || !latestAiMessage}
                className="p-1.5 rounded-lg border bg-[#252D3A] border-[#AEBBCB]/25 hover:border-[#C5A46D] text-[#F3F5F8] hover:text-[#C5A46D] disabled:opacity-40 transition-colors"
                title={mekuLang === 'bn' ? 'আবার শুনুন (Replay)' : 'Replay Meku Response'}
                aria-label="Replay Meku response"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (speechEnabled) interruptMekuSpeech();
                  setSpeechEnabled((s) => !s);
                }}
                className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 text-[10px] font-mono transition-colors ${
                  speechEnabled
                    ? 'bg-[#252D3A] border-[#C5A46D]/40 text-[#C5A46D]'
                    : 'bg-[#C92A2A]/25 border-[#C92A2A]/60 text-white'
                }`}
                title={speechEnabled ? 'Voice output active (mute audio)' : 'Voice output muted (click to unmute)'}
                aria-label="Toggle Meku speech output"
              >
                {speechEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {!speechEnabled && <span>Muted</span>}
              </button>
            </div>
          </div>

          {/* Meku 3D Full-Body Rigged Workshop Character */}
          <div className="relative z-10 flex flex-col items-center">
            <MekuCharacter state={mekuState} isAudioSpeaking={isAudioSpeaking} size="lg" />
          </div>

          {/* Connected Speech Bubble Directly Below Meku */}
          <motion.div
            key={mekuBubbleText.slice(0, 32)}
            initial={{ opacity: 0.55, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="relative z-10 bg-white text-[#182235] rounded-2xl p-3.5 sm:p-4 shadow-xl border-2 border-[#C5A46D]/45"
          >
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 bg-white border-l-2 border-t-2 border-[#C5A46D]/45 rotate-45" />

            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#AEBBCB]/30 text-[10px] font-mono">
              <span className="font-bold text-[#C92A2A] uppercase tracking-wider">
                {mekuLang === 'bn' ? 'মেকু বলছে' : 'Meku Says'} {isAudioSpeaking ? '• Audio Active' : ''}
              </span>
              <span className="text-[#5A667A] truncate max-w-[215px]" title={voiceReport.banglaVoiceId || voiceReport.englishVoiceId || VOICE_PROVIDER_CONFIG.recommendedBanglaVoiceId}>
                {!speechEnabled
                  ? 'Audio Muted • Text Mode'
                  : mekuLang === 'bn'
                    ? (voiceReport.isGenuineBdBangla
                        ? `bn-BD: ${voiceReport.banglaVoiceId} (${voiceReport.banglaGender || 'Male'})`
                        : 'No bn-BD OS Voice (Text Ready)')
                    : (voiceReport.englishVoiceId
                        ? `${voiceReport.englishLang}: ${voiceReport.englishVoiceId} (${voiceReport.englishGender || 'Male'})`
                        : 'Text Mode')}
              </span>
            </div>

            <div className="max-h-32 overflow-y-auto pr-1 text-xs sm:text-[13px] leading-relaxed">
              <FormattedMessageBody text={mekuBubbleText} />
            </div>

            {lastVoiceNote && (
              <p className="mt-2 pt-1.5 border-t border-[#AEBBCB]/25 text-[10px] font-mono text-[#5A667A]">
                Voice Status: {lastVoiceNote}
              </p>
            )}
          </motion.div>

          {/* Collected Vehicle / Part Context Slots */}
          <div className="relative z-10 rounded-2xl bg-[#0E172B]/90 border border-[#252D3A] p-3 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-[#AEBBCB] flex items-center gap-1.5 font-semibold">
                <Car className="w-3.5 h-3.5 text-[#C92A2A]" />
                <span>{mekuLang === 'bn' ? 'সংগ্রহীত গাড়ির তথ্য' : 'ACTIVE VEHICLE INQUIRY'}</span>
              </span>
              <span className="text-[#C5A46D]">
                {catalogSource === 'mysql-database' ? 'MYSQL DATABASE' : 'DEMO CATALOG'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="px-2.5 py-1 rounded-lg bg-[#14213D] border border-[#252D3A] truncate">
                <span className="text-[#AEBBCB]">Brand: </span>
                <strong className="text-white">{activeInquiry.brand || activeSession.vehicleContext?.brand || '—'}</strong>
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-[#14213D] border border-[#252D3A] truncate">
                <span className="text-[#AEBBCB]">Model/Yr: </span>
                <strong className="text-white">
                  {`${activeInquiry.model || activeSession.vehicleContext?.model || ''} ${activeInquiry.year || activeSession.vehicleContext?.year || ''}`.trim() || '—'}
                </strong>
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-[#14213D] border border-[#252D3A] truncate">
                <span className="text-[#AEBBCB]">Part: </span>
                <strong className="text-white">{activeInquiry.partName || '—'}</strong>
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-[#14213D] border border-[#252D3A] truncate">
                <span className="text-[#AEBBCB]">Condition: </span>
                <strong className="text-white uppercase">{activeInquiry.condition || '—'}</strong>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================================
            RIGHT / LOWER COLUMN: CONVERSATION STREAM, PRODUCT CARDS & INPUT
           ===================================================================== */}
        <section className="lg:col-span-7 xl:col-span-8 min-w-0 w-full bg-white rounded-3xl border border-[#AEBBCB]/45 shadow-card overflow-hidden flex flex-col h-[660px] sm:h-[750px]">

          {/* Workspace Header */}
          <div className="px-4 py-3 sm:px-6 bg-[#14213D] text-white border-b border-[#252D3A] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-heading font-bold text-sm sm:text-base text-white">
                {mekuLang === 'bn' ? 'মেকু — আপনার AI মেকানিক' : 'Meku — Your Friendly AI Mechanic'}
              </h1>
              <span className="px-2 py-0.5 rounded bg-[#C92A2A]/20 border border-[#C92A2A]/50 text-[#F3F5F8] text-[10px] font-mono font-bold uppercase">
                {catalogSource === 'mysql-database' ? 'Live MySQL API' : 'Frontend Demo'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNewChat}
                className="px-2.5 py-1.5 rounded-xl bg-[#252D3A] hover:bg-[#C92A2A] text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                title="Start New Consultation"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{mekuLang === 'bn' ? 'নতুন চ্যাট' : 'New Chat'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsHistoryDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] border border-[#AEBBCB]/25 text-[#F3F5F8] text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <History className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>{mekuLang === 'bn' ? `ইতিহাস (${sessions.length})` : `History (${sessions.length})`}</span>
              </button>

              <button
                type="button"
                onClick={() => setMekuLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] border border-[#AEBBCB]/25 text-xs font-semibold transition-colors"
                title="Switch Bangla / English"
              >
                <Globe className="w-3.5 h-3.5 text-[#C92A2A]" />
                <span className={mekuLang === 'bn' ? 'text-white' : 'text-[#AEBBCB]'}>বাংলা</span>
                <span className="text-white/25">/</span>
                <span className={mekuLang === 'en' ? 'text-white' : 'text-[#AEBBCB]'}>EN</span>
              </button>
            </div>
          </div>

          {/* Safety Assurance Bar */}
          <div className="px-4 py-1.5 bg-[#F3F5F8] border-b border-[#AEBBCB]/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A667A]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
              <span>
                {catalogSource === 'mysql-database'
                  ? (mekuLang === 'bn'
                      ? 'লাইভ MySQL ডাটাবেজ ও সেফটি-ফার্স্ট অটোমোটিভ গাইড • অনুমান ছাড়া ডায়াগনোসিস'
                      : 'Live MySQL Grounded • Safety-first automotive guidance & sequential voice')
                  : (mekuLang === 'bn'
                      ? 'ডেমো ক্যাটালগ ভিত্তিক • আপনার অনুমতি ছাড়া কোনো অর্ডার হবে না'
                      : 'Demo Fallback Active • Explicit confirmation required before cart')}
              </span>
            </span>
            <Link to="/rare-parts-request" className="text-[#C92A2A] font-semibold hover:underline">
              Rare Parts Request →
            </Link>
          </div>

          {/* Scrollable Message Stream */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F3F5F8]/55">
            {activeSession.messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-9 h-9 rounded-xl bg-[#14213D] border border-[#AEBBCB]/30 flex items-center justify-center shrink-0 mt-0.5 overflow-hidden">
                      <MekuCharacter state={msg.outcomeState || 'idle'} size="xs" />
                    </div>
                  )}

                  <div className={`max-w-[92%] sm:max-w-[82%] space-y-2.5 ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`p-3.5 sm:p-4 rounded-2xl shadow-sm ${
                        isUser
                          ? 'bg-[#14213D] text-white rounded-tr-none border border-[#252D3A]'
                          : 'bg-white text-[#182235] rounded-tl-none border border-[#AEBBCB]/40'
                      }`}
                    >
                      {!isUser && (
                        <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-[#AEBBCB]/25 text-[10px] font-mono">
                          <span className="font-bold text-[#14213D] uppercase">
                            {msg.source === 'mysql-database' ? 'Meku • Live Database' : msg.isDemo ? 'Meku • Demo' : 'Meku • Automotive AI'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                interruptMekuSpeech();
                                const isBn = mekuLang === 'bn' && Boolean(msg.spokenTextBn || msg.textBn);
                                const txt = isBn
                                  ? (msg.spokenTextBn || msg.textBn)
                                  : (msg.spokenTextEn || msg.textEn || msg.text);
                                cancelSpeechRef.current = speakWithMeku({
                                  text: txt,
                                  isBangla: isBn,
                                  onStart: ({ hasAudio, voiceId, lang }) => {
                                    if (hasAudio) {
                                      setIsAudioSpeaking(true);
                                      setMekuState('speaking');
                                      setLastVoiceNote(voiceId ? `Playing: ${voiceId} (${lang})` : 'Playing...');
                                    }
                                  },
                                  onEnd: ({ reason } = {}) => {
                                    setIsAudioSpeaking(false);
                                    if (reason === 'autoplay-blocked') {
                                      setLastVoiceNote(
                                        mekuLang === 'bn'
                                          ? 'অডিও প্লে করতে আবার Replay চাপুন।'
                                          : 'Tap Replay to enable audio playback.'
                                      );
                                    }
                                    setMekuState('idle');
                                  },
                                });
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F3F5F8] hover:bg-[#14213D] hover:text-white text-[#14213D] transition-colors"
                              title="Play / Replay spoken answer"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{mekuLang === 'bn' ? 'শুনুন' : 'Play'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {msg.attachedImage && (
                        <div className="mb-2.5 rounded-xl overflow-hidden border border-white/15 bg-[#0E172B] max-w-xs">
                          <img
                            src={msg.attachedImage}
                            alt={msg.attachedFileName || 'Part photo'}
                            className="w-full max-h-44 object-cover"
                          />
                        </div>
                      )}

                      {isUser ? (
                        <p className="text-[13px] sm:text-sm leading-relaxed">{msg.text}</p>
                      ) : (
                        <FormattedMessageBody
                          text={mekuLang === 'bn' && msg.textBn ? msg.textBn : (msg.textEn || msg.text)}
                        />
                      )}

                      {!isUser && msg.safetyNotice && (
                        <div className="mt-2.5 p-2 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-[11px] text-amber-900">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{msg.safetyNotice}</span>
                        </div>
                      )}

                      <span className={`block text-[10px] mt-1.5 text-right font-mono ${
                        isUser ? 'text-[#AEBBCB]/70' : 'text-[#5A667A]/70'
                      }`}>
                        {msg.time}
                      </span>
                    </div>

                    {/* Quick Replies */}
                    {!isUser && msg.quickReplies && msg.quickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.quickReplies.map((qr, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSendText(qr)}
                            className="px-3 py-1.5 rounded-full bg-[#14213D]/5 hover:bg-[#C92A2A] text-[#14213D] hover:text-white border border-[#14213D]/20 hover:border-[#C92A2A] text-xs font-semibold transition-all"
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Product Discovery Cards */}
                    {msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                      <div className="space-y-3">
                        {msg.recommendedProducts.map((product) => (
                          <AiProductCard key={product.id} product={product} />
                        ))}
                      </div>
                    )}

                    {/* Verified Garages & Mechanics Cards (Phase 5 Real DB Grounding) */}
                    {((msg.recommendedGarages && msg.recommendedGarages.length > 0) ||
                      (msg.recommendedMechanics && msg.recommendedMechanics.length > 0)) && (
                      <div className="space-y-2.5">
                        {(msg.recommendedGarages || []).map((g) => (
                          <Link
                            key={g.id}
                            to={`/garages/${g.id}`}
                            className="block p-3.5 rounded-2xl bg-white border border-[#AEBBCB]/40 hover:border-[#C92A2A] transition-colors text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-[#14213D]">{g.name}</span>
                              <div className="flex items-center gap-1.5">
                                {g.isDemo && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[9px]">
                                    DEMO
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                  Verified Garage
                                </span>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1">
                              {g.area}, {g.city} • {g.contactPhone}
                            </p>
                          </Link>
                        ))}
                        {(msg.recommendedMechanics || []).map((m) => (
                          <Link
                            key={m.id}
                            to={`/mechanics/${m.id}`}
                            className="block p-3.5 rounded-2xl bg-white border border-[#AEBBCB]/40 hover:border-[#C92A2A] transition-colors text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-[#14213D]">{m.fullName}</span>
                              <div className="flex items-center gap-1.5">
                                {m.isDemo && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[9px]">
                                    DEMO
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold text-[10px]">
                                  Verified Mechanic ({m.experienceYears} yrs)
                                </span>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1">
                              {m.area}, {m.city} • {m.phone}
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}

                    {/* Action / Navigation Pills */}
                    {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {msg.suggestedActions.map((act, idx) => (
                          <Link
                            key={idx}
                            to={act.to}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#14213D] text-[#14213D] hover:text-white border border-[#AEBBCB]/50 hover:border-[#14213D] text-xs font-semibold shadow-sm transition-all"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}

            {/* Searching / Thinking Feedback */}
            {isThinking && (
              <div className="flex items-center gap-2.5 pl-1">
                <div className="w-9 h-9 rounded-xl bg-[#14213D] border border-[#C5A46D]/40 flex items-center justify-center shrink-0 overflow-hidden">
                  <MekuCharacter state="searching" size="xs" />
                </div>
                <div className="px-4 py-2.5 rounded-2xl rounded-tl-none bg-white border border-[#AEBBCB]/40 shadow-sm flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                        transition={{ duration: 0.8, repeat: Infinity, delay: dot * 0.14 }}
                        className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-[#5A667A] font-medium">
                    {mekuLang === 'bn' ? 'মেকু সমস্যা বিশ্লেষণ ও ডাটাবেজ খুঁজছে...' : 'Meku is analyzing your question & checking database...'}
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Prompts Strip */}
          <div className="px-4 py-2 bg-white border-t border-[#AEBBCB]/30 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A667A] shrink-0">
              {mekuLang === 'bn' ? 'উদাহরণ:' : 'Try:'}
            </span>
            {AI_SUGGESTED_PROMPTS.map((sug) => (
              <button
                key={sug.id}
                type="button"
                onClick={() => handleSendText(sug.text)}
                className="shrink-0 px-3 py-1 rounded-full bg-[#F3F5F8] hover:bg-[#14213D] text-[#14213D] hover:text-white border border-[#AEBBCB]/40 text-xs font-medium transition-colors whitespace-nowrap"
              >
                {sug.text}
              </button>
            ))}
          </div>

          {/* Voice / Image Trays */}
          <AnimatePresence>
            {showVoicePanel && (
              <div className="px-3 sm:px-4 pt-3 bg-[#F3F5F8]">
                <AiVoiceRecorder
                  language={mekuLang}
                  onListeningStateChange={(listening) => {
                    if (listening) setMekuState('listening');
                    else setMekuState((cur) => (cur === 'listening' ? 'idle' : cur));
                  }}
                  onSendTranscript={(text) => handleSendText(text)}
                  onCancel={() => {
                    setShowVoicePanel(false);
                    setMekuState('idle');
                  }}
                />
              </div>
            )}

            {showImagePanel && (
              <div className="px-3 sm:px-4 pt-3 bg-[#F3F5F8]">
                <AiImageUploadPanel
                  imageData={uploadedImage}
                  notes={imageNotes}
                  onNotesChange={setImageNotes}
                  onSelectFile={(data) => setUploadedImage(data)}
                  onRemoveImage={() => { setUploadedImage(null); setImageNotes(''); }}
                  onSubmitImage={handleSendImageIdentify}
                  onClose={() => setShowImagePanel(false)}
                />
              </div>
            )}
          </AnimatePresence>

          {/* Accessible Composer Dock */}
          <div className="p-2.5 sm:p-4 bg-white border-t border-[#AEBBCB]/35 space-y-1.5 w-full">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendText();
              }}
              className="flex items-center gap-1.5 sm:gap-2 w-full"
            >
              <button
                type="button"
                onClick={() => {
                  interruptMekuSpeech();
                  setShowImagePanel((v) => !v);
                  setShowVoicePanel(false);
                }}
                className={`p-2 sm:p-2.5 rounded-xl border transition-all shrink-0 ${
                  showImagePanel || uploadedImage
                    ? 'bg-[#C92A2A] border-[#C92A2A] text-white'
                    : 'bg-[#F3F5F8] border-[#AEBBCB]/40 text-[#14213D] hover:border-[#C92A2A] hover:text-[#C92A2A]'
                }`}
                title="Upload spare part image"
              >
                <ImagePlus className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  interruptMekuSpeech();
                  setShowVoicePanel((v) => !v);
                  setShowImagePanel(false);
                }}
                className={`p-2 sm:p-2.5 rounded-xl border transition-all shrink-0 ${
                  showVoicePanel
                    ? 'bg-[#C92A2A] border-[#C92A2A] text-white'
                    : 'bg-[#F3F5F8] border-[#AEBBCB]/40 text-[#14213D] hover:border-[#C92A2A] hover:text-[#C92A2A]'
                }`}
                title="Speak to Meku (Bangla & English)"
              >
                <Mic className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </button>

              <input
                type="text"
                value={inputText}
                onFocus={() => {
                  interruptMekuSpeech();
                  setMekuState('listening');
                }}
                onBlur={() => {
                  setMekuState((cur) => (cur === 'listening' && !showVoicePanel ? 'idle' : cur));
                }}
                onChange={(e) => {
                  interruptMekuSpeech();
                  setMekuState('listening');
                  setInputText(e.target.value);
                }}
                placeholder={
                  mekuLang === 'bn'
                    ? 'মেকুকে বাংলা বা ইংরেজিতে লিখুন (যেমন: Yamaha FZ er brake pad lagbe)...'
                    : 'Ask Meku in Bangla or English...'
                }
                className="flex-1 min-w-0 h-10 sm:h-11 px-3 sm:px-4 rounded-xl bg-[#F3F5F8] focus:bg-white border border-[#AEBBCB]/45 focus:border-[#C92A2A] text-xs sm:text-sm text-[#182235] placeholder:text-[#5A667A]/70 focus:outline-none transition-all"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isThinking}
                className="h-10 sm:h-11 px-3 sm:px-5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] disabled:opacity-40 text-white font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm active:scale-95 shrink-0"
              >
                <span className="hidden sm:inline">{mekuLang === 'bn' ? 'পাঠান' : 'Send'}</span>
                <Send className="w-4 h-4" />
              </button>
            </form>

            <p className="text-[10px] text-center text-[#5A667A]">
              {catalogSource === 'mysql-database'
                ? 'Meku Automotive Assistant · Connected to Live MySQL · Sequential voice (bn-BD-PradeepNeural / en-IN-PrabhatNeural)'
                : 'Meku Automotive Assistant · Demo fallback active · Sequential voice mode'}
            </p>
          </div>
        </section>
      </div>

      {/* History, Vehicle Preset & Backend API Status Drawer */}
      <AnimatePresence>
        {isHistoryDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsHistoryDrawerOpen(false)}
              className="fixed inset-0 bg-[#0E172B]/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 260 }}
              className="relative w-80 sm:w-96 max-w-[90vw] bg-[#F3F5F8] h-full p-5 z-10 shadow-2xl overflow-y-auto space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#AEBBCB]/40">
                <span className="font-heading font-bold text-sm text-[#14213D]">
                  Meku History & Vehicle Setup
                </span>
                <button
                  type="button"
                  onClick={() => setIsHistoryDrawerOpen(false)}
                  className="p-1 rounded-lg text-[#5A667A] hover:text-[#14213D]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-2xl bg-[#14213D] p-4 text-white space-y-3">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#C5A46D] flex items-center gap-1.5 font-semibold">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Set Vehicle Baseline</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={activeSession.vehicleContext?.brand || ''}
                    onChange={(e) => handleVehicleChange('brand', e.target.value)}
                    placeholder="Brand (Yamaha)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E172B] border border-[#252D3A] text-xs text-white focus:outline-none focus:border-[#C92A2A]"
                  />
                  <input
                    type="text"
                    value={activeSession.vehicleContext?.model || ''}
                    onChange={(e) => handleVehicleChange('model', e.target.value)}
                    placeholder="Model (FZ V2)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E172B] border border-[#252D3A] text-xs text-white focus:outline-none focus:border-[#C92A2A]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">
                  Saved Consultations ({sessions.length})
                </span>
                <div className="space-y-1.5">
                  {sessions.map((sess) => {
                    const isActive = sess.id === activeSession.id;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => {
                          interruptMekuSpeech();
                          setActiveSessionId(sess.id);
                          setIsHistoryDrawerOpen(false);
                        }}
                        className={`flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer border transition-all ${
                          isActive
                            ? 'bg-[#14213D] text-white border-[#C92A2A]/50'
                            : 'bg-white hover:bg-[#F3F5F8] text-[#182235] border-[#AEBBCB]/35'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MessageSquare className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#C92A2A]' : 'text-[#5A667A]'}`} />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{sess.title}</p>
                            <p className={`text-[10px] ${isActive ? 'text-[#AEBBCB]' : 'text-[#5A667A]'}`}>
                              {sess.messages.length} msgs · {sess.updatedAt}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(e, sess.id)}
                          className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#AEBBCB]/40 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#14213D]">
                  <Server className="w-3.5 h-3.5 text-[#C92A2A]" />
                  <span>Backend Integration Hooks</span>
                </div>
                <div className="space-y-1.5">
                  {AI_BACKEND_CAPABILITIES.map((cap) => (
                    <div key={cap.id} className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-[#5A667A] truncate">{cap.label}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#F3F5F8] text-[#14213D] font-mono shrink-0 border border-[#AEBBCB]/30">
                        {cap.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
