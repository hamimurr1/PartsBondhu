import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, X, Send, Mic, MicOff, ShoppingBag, 
  ArrowRight, Bot, User, Check, RefreshCw, Volume2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function AiAssistantDrawer() {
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

  const [messages, setMessages] = useState([
    {
      id: 'm-1',
      sender: 'ai',
      text: 'আসসালামু আলাইকুম! আমি PartsBondhu AI সহকারী। আপনার যেকোনো মোটরসাইকেল, গাড়ি বা ট্রাক্টরের স্পেয়ার পার্টস খুঁজে পেতে আমাকে সরাসরি বাংলা অথবা ইংরেজিতে বলুন।',
      textEn: 'Hello! I am PartsBondhu AI Assistant. Tell me what automotive or agricultural spare part you need in Bangla or English, and I will find the exact match from verified sellers.',
      time: 'Just now'
    }
  ]);

  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isAiOpen) {
      scrollToBottom();
    }
  }, [messages, isAiOpen]);

  // If triggered with an initial query from another page
  useEffect(() => {
    if (aiInitialQuery && isAiOpen) {
      handleUserSend(aiInitialQuery);
      setAiInitialQuery('');
    }
  }, [aiInitialQuery, isAiOpen]);

  const sampleSuggestions = [
    'আমার Yamaha FZ বাইকের rear brake pad লাগবে',
    'Honda CB horn price in Dhaka',
    'Sonalika tractor hydraulic pump',
    'Toyota Axio reconditioned engine head'
  ];

  const handleUserSend = (textToSend) => {
    const query = textToSend || inputText;
    if (!query.trim()) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: query,
      time: 'Now'
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsThinking(true);

    // Intelligent Mock Search for matching parts
    setTimeout(() => {
      const lower = query.toLowerCase();
      let matched = [];

      if (lower.includes('brake') || lower.includes('ব্রেক') || lower.includes('fz')) {
        matched = products.filter(p => p.id === 'pb-001');
      } else if (lower.includes('horn') || lower.includes('হর্ন') || lower.includes('cb')) {
        matched = products.filter(p => p.id === 'pb-003');
      } else if (lower.includes('clutch') || lower.includes('ক্লাচ') || lower.includes('pulsar')) {
        matched = products.filter(p => p.id === 'pb-002');
      } else if (lower.includes('tractor') || lower.includes('ট্রাক্টর') || lower.includes('pump') || lower.includes('পাম্প')) {
        matched = products.filter(p => p.id === 'pb-005');
      } else if (lower.includes('head') || lower.includes('engine') || lower.includes('ইঞ্জিন') || lower.includes('axio')) {
        matched = products.filter(p => p.id === 'pb-007');
      } else {
        // Fallback matched
        matched = products.slice(0, 2);
      }

      const aiReply = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: `আমি আপনার জন্য ${matched.length} টি মানানসই স্পেয়ার পার্টস খুঁজে পেয়েছি। বিক্রেতা এবং ওয়ারেন্টি পরীক্ষা করে সরাসরি অর্ডার করতে পারেন:`,
        textEn: `I found ${matched.length} matching spare parts from verified merchants matching your vehicle specifications:`,
        recommendedProducts: matched,
        time: 'Now'
      };

      setMessages((prev) => [...prev, aiReply]);
      setIsThinking(false);
    }, 1200);
  };

  const toggleVoiceSimulation = () => {
    if (!isRecording) {
      setIsRecording(true);
      // Simulate speech-to-text audio capture
      setTimeout(() => {
        setIsRecording(false);
        setInputText('আমার Yamaha FZ বাইকের rear brake pad লাগবে');
      }, 2500);
    } else {
      setIsRecording(false);
    }
  };

  return (
    <>
      {/* Floating Launcher Button (Motorsport Navy & Racing Red) */}
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsAiOpen(true)}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 flex items-center gap-2 p-3 sm:px-4 sm:py-3 rounded-full bg-[#14213D] text-[#F3F5F8] font-semibold shadow-panel border border-[#C92A2A]/50 hover:border-[#C92A2A] hover:bg-[#252D3A] transition-all"
        title="Open PartsBondhu AI Assistant"
      >
        <div className="relative">
          <Sparkles className="w-5 h-5 text-[#C92A2A]" />
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#C92A2A] ring-1 ring-white" />
        </div>
        <span className="hidden sm:inline text-xs font-heading font-bold tracking-wide">PartsBondhu AI</span>
      </motion.button>

      {/* Drawer Overlay & Panel */}
      <AnimatePresence>
        {isAiOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAiOpen(false)}
              className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            />

            {/* Slide-in Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-lg bg-navy-950 text-white h-full shadow-2xl flex flex-col border-l border-navy-800 z-10"
            >
              {/* Header */}
              <div className="p-4 border-b border-navy-800 flex items-center justify-between bg-navy-900">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-orange to-brand-cyan flex items-center justify-center text-white shadow-glow-orange">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-bold text-base text-white">PartsBondhu AI</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/30">
                        Smart Finder
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">Natural Language Spare Parts Search</p>
                  </div>
                </div>

                <button
                  onClick={() => setIsAiOpen(false)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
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
                        <div className="w-8 h-8 rounded-lg bg-brand-orange/20 text-brand-orange flex items-center justify-center shrink-0 mt-0.5 border border-brand-orange/30">
                          <Bot className="w-4 h-4" />
                        </div>
                      )}

                      <div className={`max-w-[85%] space-y-3 ${isUser ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`p-3.5 rounded-2xl ${
                            isUser
                              ? 'bg-brand-orange text-white rounded-tr-none font-medium'
                              : 'bg-navy-900 border border-navy-800 text-slate-200 rounded-tl-none'
                          }`}
                        >
                          <p className="leading-relaxed">
                            {language === 'bn' ? msg.text : (msg.textEn || msg.text)}
                          </p>
                          <span className="block text-[10px] opacity-60 text-right mt-1">
                            {msg.time}
                          </span>
                        </div>

                        {/* If AI recommended products attached to message */}
                        {msg.recommendedProducts && (
                          <div className="space-y-2 mt-2">
                            {msg.recommendedProducts.map((p) => (
                              <div
                                key={p.id}
                                className="p-3 rounded-xl bg-navy-900/90 border border-navy-700/80 hover:border-brand-orange/60 transition-all flex items-center gap-3"
                              >
                                <img
                                  src={p.images?.[0]}
                                  alt={p.name}
                                  className="w-14 h-14 rounded-lg object-cover bg-slate-800 shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-xs font-bold text-white truncate" title={p.name}>
                                    {p.name}
                                  </h4>
                                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                                    <span className="font-mono text-brand-cyan">OEM: {p.partNumber}</span>
                                    <span>•</span>
                                    <span>{p.seller?.location}</span>
                                  </div>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="text-xs font-bold text-amber-400">
                                      {formatPrice(p.price)}
                                    </span>
                                    <button
                                      onClick={() => addToCart(p, 1)}
                                      className="px-2.5 py-1 rounded bg-brand-orange hover:bg-brand-orange-hover text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
                                    >
                                      <ShoppingBag className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {isUser && (
                        <div className="w-8 h-8 rounded-lg bg-navy-800 text-slate-300 flex items-center justify-center shrink-0 mt-0.5 border border-navy-700">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Thinking indicator */}
                {isThinking && (
                  <div className="flex items-center gap-2 text-slate-400 text-xs pl-11">
                    <RefreshCw className="w-4 h-4 animate-spin text-brand-cyan" />
                    <span>Searching catalog & matching seller parts...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Suggestions chips */}
              <div className="px-4 py-2 border-t border-navy-800/80 bg-navy-900/40">
                <p className="text-[11px] text-slate-400 font-medium mb-1.5 flex items-center gap-1">
                  <span>Suggested questions:</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {sampleSuggestions.map((sug, i) => (
                    <button
                      key={i}
                      onClick={() => handleUserSend(sug)}
                      className="px-2.5 py-1 rounded-full bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white border border-navy-700 text-[11px] transition-colors"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice waveform simulation banner if recording */}
              {isRecording && (
                <div className="px-4 py-2.5 bg-brand-orange/15 border-t border-brand-orange/30 flex items-center justify-between text-xs text-brand-orange">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                    <span className="font-semibold">Listening to voice (Bangla/English)...</span>
                  </div>
                  {/* Voice waveform animation */}
                  <div className="flex items-center gap-1 h-4">
                    <span className="w-1 h-3 bg-brand-orange animate-pulse" />
                    <span className="w-1 h-5 bg-brand-orange animate-pulse" />
                    <span className="w-1 h-2 bg-brand-orange animate-pulse" />
                    <span className="w-1 h-4 bg-brand-orange animate-pulse" />
                  </div>
                </div>
              )}

              {/* Input Form */}
              <div className="p-3 border-t border-navy-800 bg-navy-900">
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
                        ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                        : 'bg-navy-800 border-navy-700 text-slate-400 hover:text-brand-orange hover:bg-navy-700'
                    }`}
                    title={isRecording ? 'Stop voice recognition' : 'Speak part name (Microphone)'}
                  >
                    {isRecording ? <MicOff className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Type part name in Bangla or English..."
                    className="flex-1 bg-navy-950 border border-navy-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-orange"
                  />

                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className="p-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-glow-orange"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
                <p className="text-[10px] text-slate-500 mt-1.5 text-center">
                  PartsBondhu AI v2.4 • Connected to Bangladesh live inventory
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
