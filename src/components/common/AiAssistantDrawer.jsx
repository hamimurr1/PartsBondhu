import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  X, Send, Mic, MicOff, ShoppingBag,
  ArrowRight, User, RefreshCw, ExternalLink, Check,
  Volume2, VolumeX, Square, RotateCcw, Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import MekuCharacter from '../ai/MekuCharacter';
import { useMarketplace } from '../../context/MarketplaceContext';
import {
  EMPTY_INQUIRY,
  sendAssistantMessage,
  AI_SUGGESTED_PROMPTS,
  transcribeVoiceInput,
  speakWithMeku,
  stopMekuSpeech,
} from '../../services/aiAssistantService';

export default function AiAssistantDrawer() {
  const { pathname } = useLocation();
  const isAiPage = pathname === '/ai-assistant';
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const {
    isAiOpen,
    setIsAiOpen,
    aiInitialQuery,
    setAiInitialQuery,
    products,
    addToCart,
    formatPrice,
    language
  } = useMarketplace();

  const [drawerLang, setDrawerLang] = useState('bn');
  const [drawerInquiry, setDrawerInquiry] = useState({ ...EMPTY_INQUIRY });
  const [drawerMekuState, setDrawerMekuState] = useState('greeting');
  const [drawerSpeechEnabled, setDrawerSpeechEnabled] = useState(true);
  const [isDrawerAudioSpeaking, setIsDrawerAudioSpeaking] = useState(false);
  const cancelDrawerSpeechRef = useRef(() => {});
  const [messages, setMessages] = useState([
    {
      id: 'm-1',
      sender: 'ai',
      isDemo: true,
      outcomeState: 'greeting',
      textBn: 'আসসালামু আলাইকুম! আমি মেকু (Meku)। আপনার গাড়ি বা বাইকের কোন পার্টসটি খুঁজে দিচ্ছি?',
      textEn: "Hello! I'm Meku, your PartsBondhu mechanic. Which car or bike part are you looking for?",
      time: 'Just now'
    }
  ]);

  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [confirmProductId, setConfirmProductId] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isAiOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setDrawerMekuState('greeting');
      const t = setTimeout(() => setDrawerMekuState((c) => (c === 'greeting' ? 'idle' : c)), 2500);
      return () => clearTimeout(t);
    }
  }, [isAiOpen]);

  useEffect(() => {
    if (isAiOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isAiOpen, isThinking]);

  useEffect(() => {
    if (aiInitialQuery && isAiOpen) {
      handleUserSend(aiInitialQuery);
      setAiInitialQuery('');
    }
  }, [aiInitialQuery, isAiOpen]);

  const interruptDrawerSpeech = () => {
    cancelDrawerSpeechRef.current?.();
    stopMekuSpeech();
    setIsDrawerAudioSpeaking(false);
  };

  const speakDrawerReply = (reply, targetLang = drawerLang) => {
    if (!drawerSpeechEnabled || !reply) return;
    const isBn = targetLang === 'bn';
    const text = isBn
      ? (reply.spokenTextBn || reply.textBn || reply.textEn || reply.text)
      : (reply.spokenTextEn || reply.textEn || reply.textBn || reply.text);
    const outcome = reply.outcomeState || 'idle';
    cancelDrawerSpeechRef.current = speakWithMeku({
      text,
      isBangla: isBn,
      onStart: ({ hasAudio }) => {
        if (hasAudio) {
          setIsDrawerAudioSpeaking(true);
          setDrawerMekuState('speaking');
        }
      },
      onEnd: () => {
        setIsDrawerAudioSpeaking(false);
        setDrawerMekuState(outcome);
      },
    });
  };

  const handleUserSend = async (textToSend) => {
    const query = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!query || isThinking) return;

    interruptDrawerSpeech();

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsThinking(true);
    setDrawerMekuState('searching');

    const aiReply = await sendAssistantMessage({
      message: query,
      inquiryState: drawerInquiry,
      language: drawerLang,
      products,
      conversationHistory: messages.slice(-10).map((m) => ({
        sender: m.sender,
        text: m.sender === 'user' ? m.text : (drawerLang === 'bn' ? (m.textBn || m.textEn) : (m.textEn || m.textBn)),
      })),
    });

    if (aiReply.updatedInquiry) {
      setDrawerInquiry(aiReply.updatedInquiry);
    }
    setMessages((prev) => [...prev, aiReply]);
    setIsThinking(false);
    setDrawerMekuState(aiReply.outcomeState || 'idle');
    speakDrawerReply(aiReply, drawerLang);
  };

  const toggleVoiceSimulation = () => {
    const SpeechRec =
      typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (isRecording) {
      setIsRecording(false);
      setDrawerMekuState('idle');
      return;
    }

    if (!SpeechRec) {
      setInputText('');
      setDrawerMekuState('idle');
      setMessages((prev) => [
        ...prev,
        {
          id: `voice-err-${Date.now()}`,
          sender: 'ai',
          outcomeState: 'not-found',
          textBn: 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। Chrome/Edge ব্যবহার করুন অথবা নিচে টাইপ করুন।',
          textEn: 'Voice recognition is not supported in this browser. Use Chrome/Edge or type your question.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      return;
    }

    try {
      interruptDrawerSpeech();
      const rec = new SpeechRec();
      rec.lang = drawerLang === 'bn' ? 'bn-BD' : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onstart = () => {
        setIsRecording(true);
        setDrawerMekuState('listening');
      };
      rec.onresult = (event) => {
        let txt = '';
        for (let i = 0; i < event.results.length; i++) {
          txt += event.results[i][0]?.transcript || '';
        }
        if (txt.trim()) setInputText(txt.trim());
        if (event.results[event.results.length - 1]?.isFinal && txt.trim()) {
          setIsRecording(false);
          setDrawerMekuState('idle');
          handleUserSend(txt.trim());
        }
      };
      rec.onerror = (ev) => {
        setIsRecording(false);
        setDrawerMekuState('idle');
        setMessages((prev) => [
          ...prev,
          {
            id: `voice-err-${Date.now()}`,
            sender: 'ai',
            outcomeState: 'not-found',
            textBn: `ভয়েস ইনপুট নেওয়া যায়নি (${ev?.error || 'error'})। মাইক্রোফোন অনুমতি পরীক্ষা করুন অথবা টাইপ করুন।`,
            textEn: `Voice input failed (${ev?.error || 'error'}). Check microphone permissions or type your message.`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      };
      rec.onend = () => {
        setIsRecording(false);
        setDrawerMekuState((cur) => (cur === 'listening' ? 'idle' : cur));
      };
      rec.start();
    } catch {
      setIsRecording(false);
      setDrawerMekuState('idle');
    }
  };

  return (
    <>
      {/* Floating Meku Launcher Pill (Hidden on /ai-assistant and auth forms to prevent mobile overlap) */}
      {!isAiPage && !isAuthPage && (
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsAiOpen(true)}
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 flex items-center gap-2 p-2 sm:pr-4 sm:pl-2 sm:py-2 rounded-full bg-[#14213D] text-[#F3F5F8] font-semibold shadow-panel border border-[#C92A2A]/55 hover:border-[#C92A2A] hover:bg-[#252D3A] transition-all"
          title="Ask Meku (AI Mechanic)"
        >
          <div className="w-9 h-9 rounded-full bg-[#0E172B] border border-[#C5A46D]/45 overflow-hidden flex items-center justify-center shrink-0">
            <MekuCharacter state="greeting" size="xs" />
          </div>
          <div className="hidden sm:flex flex-col items-start leading-tight">
            <span className="text-xs font-heading font-bold tracking-wide text-white">মেকু · Ask Meku</span>
            <span className="text-[9px] font-mono text-[#C5A46D] uppercase">AI Mechanic</span>
          </div>
        </motion.button>
      )}

      {/* Quick Drawer Overlay & Panel */}
      <AnimatePresence>
        {isAiOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAiOpen(false)}
              className="fixed inset-0 bg-[#0E172B]/65 backdrop-blur-sm"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="relative w-full max-w-lg bg-[#0E172B] text-white h-full shadow-2xl flex flex-col border-l border-[#252D3A] z-10"
            >
              {/* Header featuring Meku */}
              <div className="p-4 border-b border-[#252D3A] flex items-center justify-between bg-[#14213D]">
                <div className="flex items-center gap-3">
                  <div className="w-20 h-20 rounded-xl bg-[#0E172B] border border-[#C5A46D]/50 flex items-center justify-center overflow-hidden shrink-0">
                    <MekuCharacter state={drawerMekuState} isAudioSpeaking={isDrawerAudioSpeaking} size="drawer" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-bold text-base text-white">মেকু (Meku)</h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#C92A2A]/20 text-[#F3F5F8] border border-[#C92A2A]/40">
                        MALE AI
                      </span>
                    </div>
                    <p className="text-[11px] text-[#AEBBCB]">Your Friendly AI Mechanic</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDrawerLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                    className="px-2 py-1 rounded-lg bg-[#252D3A] text-[10px] font-mono font-bold text-[#F3F5F8] border border-[#AEBBCB]/25 flex items-center gap-1"
                    title="Switch Drawer Language"
                  >
                    <Globe className="w-3 h-3 text-[#C92A2A]" />
                    <span>{drawerLang === 'bn' ? 'বাংলা' : 'EN'}</span>
                  </button>
                  {isDrawerAudioSpeaking && (
                    <button
                      type="button"
                      onClick={interruptDrawerSpeech}
                      className="p-1.5 rounded-lg bg-[#C92A2A] text-white"
                      title="Stop Speaking"
                    >
                      <Square className="w-3 h-3 fill-current" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (drawerSpeechEnabled) interruptDrawerSpeech();
                      setDrawerSpeechEnabled((s) => !s);
                    }}
                    className={`p-1.5 rounded-lg border ${drawerSpeechEnabled ? 'bg-[#252D3A] border-[#C5A46D]/40 text-[#C5A46D]' : 'bg-[#C92A2A]/25 border-[#C92A2A]/60 text-white'}`}
                    title={drawerSpeechEnabled ? 'Mute Drawer Voice' : 'Unmute Drawer Voice'}
                  >
                    {drawerSpeechEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  <Link
                    to="/ai-assistant"
                    onClick={() => {
                      interruptDrawerSpeech();
                      setIsAiOpen(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-[11px] font-semibold flex items-center gap-1 transition-colors"
                  >
                    <span>Full</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <button
                    onClick={() => {
                      interruptDrawerSpeech();
                      setIsAiOpen(false);
                    }}
                    className="p-1.5 rounded-lg text-[#AEBBCB] hover:text-white hover:bg-[#252D3A] transition-colors"
                    aria-label="Close AI drawer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Chat Message Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="w-8 h-8 rounded-lg bg-[#14213D] flex items-center justify-center shrink-0 mt-0.5 border border-[#C5A46D]/35 overflow-hidden">
                          <MekuCharacter state={msg.outcomeState || 'idle'} size="xs" />
                        </div>
                      )}

                      <div className={`max-w-[85%] space-y-2.5 ${isUser ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`p-3.5 rounded-2xl ${
                            isUser
                              ? 'bg-[#C92A2A] text-white rounded-tr-none font-medium'
                              : 'bg-[#14213D] border border-[#252D3A] text-[#F3F5F8] rounded-tl-none'
                          }`}
                        >
                          {!isUser && msg.isDemo && (
                            <span className="inline-block mb-1.5 px-1.5 py-0.5 rounded bg-[#252D3A] text-[#C5A46D] text-[9px] font-mono uppercase tracking-wider">
                              Meku • Demo Catalog
                            </span>
                          )}
                          <p className="leading-relaxed whitespace-pre-line text-xs sm:text-[13px]">
                            {drawerLang === 'en' && msg.textEn ? msg.textEn : (msg.textBn || msg.text)}
                          </p>
                          <div className="flex items-center justify-between mt-1.5">
                            {!isUser ? (
                              <button
                                type="button"
                                onClick={() => speakDrawerReply(msg, drawerLang)}
                                className="inline-flex items-center gap-1 text-[10px] font-mono text-[#C5A46D] hover:text-white"
                                title="Replay Speech"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                <span>Replay</span>
                              </button>
                            ) : <span />}
                            <span className="text-[10px] opacity-60 font-mono">
                              {msg.time}
                            </span>
                          </div>
                        </div>

                        {!isUser && msg.quickReplies && msg.quickReplies.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.quickReplies.map((qr, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleUserSend(qr)}
                                className="px-2.5 py-1 rounded-full bg-[#252D3A] hover:bg-[#C92A2A] text-white text-[11px] font-semibold border border-[#AEBBCB]/20 transition-colors"
                              >
                                {qr}
                              </button>
                            ))}
                          </div>
                        )}

                        {msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                          <div className="space-y-2">
                            {msg.recommendedProducts.map((p) => (
                              <div
                                key={p.id}
                                className="p-3 rounded-xl bg-[#14213D] border border-[#252D3A] hover:border-[#C92A2A]/50 transition-all space-y-2"
                              >
                                <div className="flex items-center gap-3">
                                  <img
                                    src={p.images?.[0]}
                                    alt={p.name}
                                    className="w-12 h-12 rounded-lg object-cover bg-[#252D3A] shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <Link
                                      to={`/product/${p.id}`}
                                      onClick={() => setIsAiOpen(false)}
                                      className="text-xs font-bold text-white hover:text-[#C92A2A] truncate block"
                                    >
                                      {p.name}
                                    </Link>
                                    <div className="flex items-center gap-2 text-[10px] text-[#AEBBCB] mt-0.5 font-mono">
                                      <span>OEM: {p.partNumber}</span>
                                      <span>•</span>
                                      <span>{p.seller?.location}</span>
                                    </div>
                                    <div className="flex items-center justify-between mt-1.5">
                                      <span className="text-xs font-bold text-[#C5A46D]">
                                        {formatPrice(p.price)}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <Link
                                          to={`/product/${p.id}`}
                                          onClick={() => setIsAiOpen(false)}
                                          className="px-2 py-1 rounded bg-[#252D3A] hover:bg-[#323C4D] text-[#AEBBCB] hover:text-white text-[10px] font-semibold"
                                        >
                                          View
                                        </Link>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmProductId(p.id)}
                                          className="px-2.5 py-1 rounded bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-[10px] font-bold flex items-center gap-1"
                                        >
                                          <ShoppingBag className="w-3 h-3" />
                                          <span>Add</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {confirmProductId === p.id && (
                                  <div className="pt-2 border-t border-[#252D3A] flex items-center justify-between text-[11px]">
                                    <span className="text-[#C5A46D]">Confirm adding to cart?</span>
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setConfirmProductId(null)}
                                        className="px-2 py-0.5 rounded bg-[#252D3A] text-[#AEBBCB]"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          addToCart(p, 1);
                                          setConfirmProductId(null);
                                        }}
                                        className="px-2.5 py-0.5 rounded bg-[#C92A2A] text-white font-bold flex items-center gap-1"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Confirm</span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.suggestedActions.map((act, idx) => (
                              <Link
                                key={idx}
                                to={act.to}
                                onClick={() => setIsAiOpen(false)}
                                className="px-2.5 py-1 rounded-lg bg-[#252D3A] hover:bg-[#C92A2A] text-[#F3F5F8] text-[11px] font-semibold flex items-center gap-1 transition-colors"
                              >
                                <span>{act.label}</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>

                      {isUser && (
                        <div className="w-8 h-8 rounded-lg bg-[#252D3A] text-[#AEBBCB] flex items-center justify-center shrink-0 mt-0.5 border border-[#AEBBCB]/20">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {isThinking && (
                  <div className="flex items-center gap-2 text-[#AEBBCB] text-xs pl-11">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C92A2A]" />
                    <span>মেকু ডেমো ক্যাটালগ খুঁজছে...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Suggestions */}
              <div className="px-4 py-2 border-t border-[#252D3A] bg-[#14213D]/60">
                <p className="text-[10px] text-[#AEBBCB] font-mono uppercase tracking-wider mb-1.5">
                  মেকুকে জিজ্ঞাসা করুন:
                </p>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {AI_SUGGESTED_PROMPTS.slice(0, 4).map((sug) => (
                    <button
                      key={sug.id}
                      onClick={() => handleUserSend(sug.text)}
                      className="shrink-0 px-2.5 py-1 rounded-full bg-[#252D3A] hover:bg-[#C92A2A] text-[#F3F5F8] border border-[#AEBBCB]/20 text-[11px] transition-colors whitespace-nowrap"
                    >
                      {sug.text}
                    </button>
                  ))}
                </div>
              </div>

              {isRecording && (
                <div className="px-4 py-2.5 bg-[#C92A2A]/15 border-t border-[#C92A2A]/30 flex items-center justify-between text-xs text-white">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#C92A2A] animate-ping" />
                    <span className="font-semibold">Meku Listening (Demo Fallback)...</span>
                  </div>
                  <div className="flex items-center gap-1 h-4">
                    <span className="w-1 h-3 bg-[#C92A2A] animate-pulse" />
                    <span className="w-1 h-4 bg-[#C5A46D] animate-pulse" />
                    <span className="w-1 h-2 bg-[#C92A2A] animate-pulse" />
                    <span className="w-1 h-4 bg-[#C5A46D] animate-pulse" />
                  </div>
                </div>
              )}

              {/* Input Form */}
              <div className="p-3 border-t border-[#252D3A] bg-[#14213D]">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleUserSend();
                  }}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={toggleVoiceSimulation}
                    className={`p-2.5 rounded-xl border transition-all ${
                      isRecording
                        ? 'bg-[#C92A2A]/20 border-[#C92A2A] text-[#C92A2A]'
                        : 'bg-[#252D3A] border-[#AEBBCB]/20 text-[#AEBBCB] hover:text-white'
                    }`}
                    title="Voice Demo"
                  >
                    {isRecording ? <MicOff className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    onFocus={() => setDrawerMekuState('listening')}
                    onChange={(e) => {
                      setDrawerMekuState('listening');
                      setInputText(e.target.value);
                    }}
                    placeholder="মেকুকে বাংলা বা ইংরেজিতে বলুন..."
                    className="flex-1 min-w-0 bg-[#0E172B] border border-[#252D3A] focus:border-[#C92A2A] rounded-xl px-3.5 py-2 text-xs text-white placeholder-[#AEBBCB]/50 focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={!inputText.trim() || isThinking}
                    className="p-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white disabled:opacity-40 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
                <p className="text-[10px] text-[#AEBBCB]/70 mt-1.5 text-center">
                  Meku Demo Mode • Open Full View for image ID, TTS & consultation history
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
