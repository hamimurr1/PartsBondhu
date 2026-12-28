/**
 * PartsBondhu AI Mechanic ("Meku" / মেকু) — Service Abstraction (Frontend Demo Phase)
 *
 * Future Backend API Contracts:
 *   - POST /api/v1/ai/chat               (Stateful Bangla/English Conversational AI)
 *   - POST /api/v1/ai/parts-search       (Semantic + OEM Catalog Matching)
 *   - POST /api/v1/ai/vision-identify    (Computer Vision Part Identification)
 *   - POST /api/v1/ai/speech-to-text     (Bangla & English ASR)
 *   - POST /api/v1/ai/compatibility      (Chassis / VIN Fitment Verification)
 *   - GET  /api/v1/inventory/:partId     (Live Multi-Vendor Stock & Pricing)
 *
 * Safety & Transparency Rules:
 *   - Zero API keys or secrets in frontend code.
 *   - All responses are simulated against frontend `PRODUCTS` mock data and tagged `isDemo: true`.
 *   - Never invents availability, prices, sellers, or unverified compatibility.
 *   - Requires explicit user confirmation before adding items to cart or checking out.
 */

import { API_BASE_URL, apiRequest } from './apiClient.js';

export const VOICE_PROVIDER_CONFIG = {
  configuredProvider: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TTS_PROVIDER) || 'edge-neural',
  backendTtsEndpoint:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TTS_ENDPOINT) ||
    `${API_BASE_URL}/ai/tts`,
  recommendedBanglaVoiceId: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TTS_BANGLA_VOICE) || 'bn-BD-PradeepNeural',
  recommendedEnglishVoiceId: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TTS_ENGLISH_VOICE) || 'en-IN-PrabhatNeural',
};

export const AI_BACKEND_CAPABILITIES = [
  { id: 'chat', label: 'Meku Multi-Turn Conversational Flow', status: 'Live Express + MySQL', endpoint: '/api/v1/ai/chat' },
  { id: 'search', label: 'Spare Parts Catalog Search', status: 'MySQL Database Connected', endpoint: '/api/v1/ai/parts-search' },
  {
    id: 'tts',
    label: 'Meku Male Voice Output (bn-BD / en)',
    status: `Neural Male (${VOICE_PROVIDER_CONFIG.recommendedBanglaVoiceId} / ${VOICE_PROVIDER_CONFIG.recommendedEnglishVoiceId})`,
    endpoint: VOICE_PROVIDER_CONFIG.backendTtsEndpoint,
  },
  { id: 'voice', label: 'Bangla / English Voice Input (ASR)', status: 'Web Speech + Demo Fallback', endpoint: '/api/v1/ai/speech-to-text' },
  { id: 'vision', label: 'Image Part Identification', status: 'Upload Ready (Awaiting ML)', endpoint: '/api/v1/ai/vision-identify' },
  { id: 'fitment', label: 'Vehicle Compatibility Check', status: 'MySQL Fitment Table Active', endpoint: '/api/v1/ai/compatibility' },
];

export const AI_SUGGESTED_PROMPTS = [
  {
    id: 'sug-start',
    lang: 'bn',
    text: 'Amar gari start hocche na.',
  },
  {
    id: 'sug-heat',
    lang: 'bn',
    text: 'গাড়ি গরম হয়ে যাচ্ছে।',
  },
  {
    id: 'sug-chain',
    lang: 'en',
    text: 'My bike is making noise near the chain.',
  },
  {
    id: 'sug-brakepad',
    lang: 'bn',
    text: 'Amar car er jonno brake pad lagbe.',
  },
  {
    id: 'sug-ac',
    lang: 'bn',
    text: 'গাড়ির AC ঠান্ডা করছে না',
  },
  {
    id: 'sug-oem',
    lang: 'en',
    text: 'What is the difference between OEM and aftermarket parts?',
  },
];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const EMPTY_INQUIRY = {
  machineType: '',
  brand: '',
  model: '',
  year: '',
  partName: '',
  partNumber: '',
  condition: '', // 'new' | 'used' | 'any'
  budget: '',
  location: '',
  activeTopicId: '',
  symptomSeverity: '',
  lastIntent: '',
  reportedSymptoms: [],
  detectedLang: '',
};

/**
 * Web Speech API Text-to-Speech (Real browser audio when voice exists; honest silent fallback if unavailable)
 */
export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

let activeAudioElement = null;
let cachedBackendVoices = null;

/**
 * Scores Web Speech fallback voices strongly toward natural MALE speakers
 * so English never selects Zira, Heera, or Google Female defaults.
 */
function scoreMaleVoice(voice) {
  const name = (voice?.name || '').toLowerCase();
  const lang = (voice?.lang || '').toLowerCase();
  let score = 0;

  if (/pradeep|prabhat|david|mark|guy|andrew|brian|ryan|george|daniel|ravi|hemant|arjun|male/.test(name)) {
    score += 25;
  }
  if (/natural|online/.test(name)) {
    score += 8;
  }
  if (/nabanita|heera|zira|jenny|aria|samantha|victoria|susan|hazel|sonia|libby|neerja|female|google us english/.test(name)) {
    score -= 35;
  }

  if (/^bn[-_]bd$/i.test(lang)) score += 30;
  else if (/^en[-_]bd$/i.test(lang)) score += 20;
  else if (/^en[-_]in$/i.test(lang)) score += 14;
  else if (/^en[-_]gb$/i.test(lang)) score += 8;

  return score;
}

export async function fetchBackendVoiceMetadata() {
  try {
    const res = await apiRequest('/ai/tts/voices', { timeoutMs: 2500 });
    if (res?.success && res?.data) {
      cachedBackendVoices = res.data;
      return getAvailableVoiceReport();
    }
  } catch {
    cachedBackendVoices = null;
  }
  return getAvailableVoiceReport();
}

/**
 * Inspects active TTS voices (Backend Edge Neural Male first, Web Speech male fallback cleanly scored).
 * Never spoofs Kolkata (bn-IN) or silently swaps Bangla -> English.
 */
export function getAvailableVoiceReport() {
  if (cachedBackendVoices) {
    return {
      provider: cachedBackendVoices.provider || 'edge-neural',
      banglaVoiceId: cachedBackendVoices.bangla?.voiceId || VOICE_PROVIDER_CONFIG.recommendedBanglaVoiceId,
      banglaLang: cachedBackendVoices.bangla?.locale || 'bn-BD',
      banglaGender: 'Male',
      isGenuineBdBangla: true,
      englishVoiceId: cachedBackendVoices.english?.voiceId || VOICE_PROVIDER_CONFIG.recommendedEnglishVoiceId,
      englishLang: cachedBackendVoices.english?.locale || 'en-IN',
      englishGender: 'Male',
      isBangladeshiEnglishAccent: false,
      hasAnyKolkataBnInFallback: false,
      totalVoices: 2,
    };
  }

  if (!isSpeechSynthesisSupported()) {
    return {
      provider: 'none',
      banglaVoiceId: null,
      banglaLang: null,
      banglaGender: null,
      isGenuineBdBangla: false,
      englishVoiceId: null,
      englishLang: null,
      englishGender: null,
      isBangladeshiEnglishAccent: false,
      hasAnyKolkataBnInFallback: false,
      totalVoices: 0,
    };
  }

  const voices = window.speechSynthesis.getVoices() || [];

  const bdBanglaVoices = voices
    .filter((v) => /^bn[-_]bd$/i.test(v.lang || ''))
    .sort((a, b) => scoreMaleVoice(b) - scoreMaleVoice(a));
  const preferredBdVoice = bdBanglaVoices[0] || null;
  const kolkataVoice = voices.find((v) => /^bn[-_]in$/i.test(v.lang || '')) || null;

  const englishVoices = voices
    .filter((v) => /^en[-_]/i.test(v.lang || ''))
    .sort((a, b) => scoreMaleVoice(b) - scoreMaleVoice(a));
  const chosenEn = englishVoices[0] || null;

  return {
    provider: 'web-speech-api',
    banglaVoiceId: preferredBdVoice ? preferredBdVoice.name : null,
    banglaLang: preferredBdVoice ? preferredBdVoice.lang : null,
    banglaGender: preferredBdVoice ? (scoreMaleVoice(preferredBdVoice) >= 20 ? 'Male' : 'Unknown') : null,
    isGenuineBdBangla: Boolean(preferredBdVoice),
    fallbackKolkataVoiceId: kolkataVoice ? kolkataVoice.name : null,
    hasAnyKolkataBnInFallback: Boolean(kolkataVoice),
    englishVoiceId: chosenEn ? chosenEn.name : null,
    englishLang: chosenEn ? chosenEn.lang : null,
    englishGender: chosenEn && scoreMaleVoice(chosenEn) > 0 ? 'Male' : 'Default',
    isBangladeshiEnglishAccent: Boolean(chosenEn && /^en[-_]bd$/i.test(chosenEn.lang || '')),
    totalVoices: voices.length,
  };
}

export function stopMekuSpeech() {
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function cleanTextForSpeech(raw = '') {
  return raw
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/•/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\n+/g, '. ')
    .trim();
}

function speakViaBrowserFallback({ spoken, isBangla, onStart, onEnd }) {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.({ hasAudio: false, reason: 'speech-synthesis-unsupported', provider: 'none', voiceId: null });
    return () => {};
  }

  try {
    const voices = window.speechSynthesis.getVoices() || [];
    const report = getAvailableVoiceReport();

    if (isBangla && !report.isGenuineBdBangla) {
      // Never silently switch Bangla to English or Kolkata bn-IN
      onEnd?.({
        hasAudio: false,
        reason: report.hasAnyKolkataBnInFallback ? 'only-bn-in-available-not-bd' : 'no-bn-bd-voice-installed',
        provider: 'web-speech-api',
        voiceId: null,
      });
      return () => {};
    }

    const matchedVoice = isBangla
      ? voices.find((v) => v.name === report.banglaVoiceId && /^bn[-_]bd$/i.test(v.lang || ''))
      : voices.find((v) => v.name === report.englishVoiceId);

    const utterance = new window.SpeechSynthesisUtterance(spoken);
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.lang = isBangla ? 'bn-BD' : (matchedVoice?.lang || 'en-US');
    utterance.rate = 0.96;
    utterance.pitch = 0.88; // Slight natural adult male timbre if falling back to browser OS voice

    let finished = false;
    const finishOnce = (hasAudio = true, extra = {}) => {
      if (!finished) {
        finished = true;
        onEnd?.({
          hasAudio,
          provider: 'web-speech-api',
          voiceId: matchedVoice?.name || utterance.lang,
          lang: utterance.lang,
          ...extra,
        });
      }
    };

    const safetyTimeout = setTimeout(() => finishOnce(false, { reason: 'timeout' }), Math.min(14000, Math.max(3000, spoken.length * 75)));

    utterance.onstart = () =>
      onStart?.({
        hasAudio: true,
        provider: 'web-speech-api',
        voiceId: matchedVoice?.name || 'System Default Male',
        lang: utterance.lang,
        isGenuineBdBangla: isBangla ? report.isGenuineBdBangla : false,
      });
    utterance.onend = () => {
      clearTimeout(safetyTimeout);
      finishOnce(true);
    };
    utterance.onerror = () => {
      clearTimeout(safetyTimeout);
      finishOnce(false, { reason: 'utterance-error' });
    };

    window.speechSynthesis.speak(utterance);

    return () => {
      clearTimeout(safetyTimeout);
      window.speechSynthesis.cancel();
      finishOnce(false, { reason: 'interrupted' });
    };
  } catch {
    onEnd?.({ hasAudio: false, reason: 'exception' });
    return () => {};
  }
}

export function speakWithMeku({ text, isBangla = true, onStart, onEnd }) {
  const spoken = cleanTextForSpeech(text);
  if (!spoken) {
    onEnd?.({ hasAudio: false, reason: 'empty-text' });
    return () => {};
  }

  stopMekuSpeech();

  // 1. Primary Path: Backend Neural Male TTS (`bn-BD-PradeepNeural` / `en-IN-PrabhatNeural`)
  if (VOICE_PROVIDER_CONFIG.backendTtsEndpoint && typeof window !== 'undefined' && typeof Audio !== 'undefined') {
    const controller = new AbortController();
    let activeBrowserCancel = null;
    const voiceId = isBangla
      ? VOICE_PROVIDER_CONFIG.recommendedBanglaVoiceId
      : VOICE_PROVIDER_CONFIG.recommendedEnglishVoiceId;

    fetch(VOICE_PROVIDER_CONFIG.backendTtsEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: spoken, lang: isBangla ? 'bn-BD' : 'en' }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
        const usedVoice = res.headers.get('X-Voice-Id') || voiceId;
        const usedLocale = res.headers.get('X-Voice-Locale') || (isBangla ? 'bn-BD' : 'en-IN');
        const blob = await res.blob();
        if (controller.signal.aborted) return;

        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        activeAudioElement = audio;

        audio.onplay = () => {
          onStart?.({
            hasAudio: true,
            provider: 'edge-neural',
            voiceId: usedVoice,
            lang: usedLocale,
            gender: 'Male',
            isGenuineBdBangla: isBangla,
          });
        };
        audio.onended = () => {
          URL.revokeObjectURL(url);
          activeAudioElement = null;
          onEnd?.({ hasAudio: true, provider: 'edge-neural', voiceId: usedVoice, lang: usedLocale });
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          activeAudioElement = null;
          onEnd?.({ hasAudio: false, reason: 'audio-playback-error' });
        };

        audio.play().catch((playErr) => {
          URL.revokeObjectURL(url);
          activeAudioElement = null;
          if (controller.signal.aborted) return;
          if (playErr?.name === 'NotAllowedError') {
            onEnd?.({ hasAudio: false, reason: 'autoplay-blocked', provider: 'edge-neural', voiceId: usedVoice, lang: usedLocale });
            return;
          }
          onEnd?.({ hasAudio: false, reason: 'audio-playback-error', provider: 'edge-neural', voiceId: usedVoice, lang: usedLocale });
        });
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        // Fallback to strictly male browser Web Speech API when backend audio fails/offline
        activeBrowserCancel = speakViaBrowserFallback({ spoken, isBangla, onStart, onEnd });
      });

    return () => {
      controller.abort();
      activeBrowserCancel?.();
      stopMekuSpeech();
    };
  }

  return speakViaBrowserFallback({ spoken, isBangla, onStart, onEnd });
}

/**
 * Extracts inquiry slots incrementally from Bangla, Banglish, or English user messages
 */
export function extractInquirySlots(message = '', prev = EMPTY_INQUIRY) {
  const q = message.toLowerCase();
  const next = { ...EMPTY_INQUIRY, ...prev };

  const brandRules = [
    { keys: ['yamaha', 'ইয়ামাহা', 'ইয়ামাহা'], brand: 'Yamaha', machine: 'motorcycles' },
    { keys: ['honda', 'হন্ডা', 'হোন্ডা'], brand: 'Honda', machine: 'motorcycles' },
    { keys: ['bajaj', 'বাজাজ', 'pulsar', 'পালসার'], brand: 'Bajaj', machine: 'motorcycles' },
    { keys: ['suzuki', 'সুজুকি', 'gixxer', 'জিক্সার'], brand: 'Suzuki', machine: 'motorcycles' },
    { keys: ['toyota', 'টয়োটা', 'axio', 'এক্সিও', 'allion', 'premio'], brand: 'Toyota', machine: 'cars' },
    { keys: ['sonalika', 'সোনালিকা'], brand: 'Sonalika', machine: 'tractors' },
    { keys: ['dongfeng', 'ডংফেং'], brand: 'Dongfeng', machine: 'power_tillers' },
    { keys: ['tata', 'টাটা'], brand: 'Tata', machine: 'commercial' },
    { keys: ['cummins', 'কামিন্স'], brand: 'Cummins', machine: 'industrial' },
  ];

  for (const r of brandRules) {
    if (r.keys.some((k) => q.includes(k))) {
      next.brand = r.brand;
      if (!next.machineType) next.machineType = r.machine;
      break;
    }
  }

  const modelPatterns = [
    { regex: /\b(fz-?s\s*v[23]|fz\s*v[23]|fzs\s*v[23])\b/i, val: (m) => m[1].toUpperCase().replace(/\s+/g, ' ') },
    { regex: /\b(r15\s*v[34]|mt-?15)\b/i, val: (m) => m[1].toUpperCase() },
    { regex: /\b(cb\s*shine|cb\s*hornet|shine|hornet)\b/i, val: (m) => m[1].replace(/\b\w/g, (c) => c.toUpperCase()) },
    { regex: /\b(pulsar\s*1[58]0)\b/i, val: (m) => m[1].replace(/\b\w/g, (c) => c.toUpperCase()) },
    { regex: /\b(gixxer(\s*sf)?)\b/i, val: (m) => m[1].replace(/\b\w/g, (c) => c.toUpperCase()) },
    { regex: /\b(axio|allion|premio|probox)\b/i, val: (m) => m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() },
    { regex: /\b(di\s*35|750|df-?1[25]|ace\s*207|6bt)\b/i, val: (m) => m[1].toUpperCase() },
  ];

  for (const mp of modelPatterns) {
    const hit = message.match(mp.regex);
    if (hit) {
      next.model = mp.val(hit);
      break;
    }
  }

  // Year detection (e.g., "2022 model", "2018", "2015")
  const yearMatch = message.match(/\b(19[89]\d|20[0-2]\d)\b/);
  if (yearMatch) {
    next.year = yearMatch[1];
  }

  if (!next.model && /\bfz\b/i.test(q)) {
    next.model = 'FZ';
  }

  // Part category detection (Bangla, Banglish & English)
  const partRules = [
    { keys: ['brake pad', 'brake', 'ব্রেক প্যাড', 'ব্রেক'], part: 'Brake Pad' },
    { keys: ['chain sprocket', 'chain', 'sprocket', 'চেইন', 'স্প্রকেট'], part: 'Chain Sprocket Kit' },
    { keys: ['clutch plate', 'clutch', 'ক্লাচ'], part: 'Clutch Plate Kit' },
    { keys: ['horn', 'হর্ন'], part: 'Electric Horn' },
    { keys: ['oil filter', 'অয়েল ফিল্টার', 'অয়েল ফিল্টার'], part: 'Oil Filter' },
    { keys: ['air filter', 'এয়ার ফিল্টার', 'ফিল্টার'], part: 'Air Filter' },
    { keys: ['hydraulic pump', 'hydraulic', 'হাইড্রোলিক পাম্প'], part: 'Hydraulic Lift Pump' },
    { keys: ['engine head', 'cylinder head', 'ইঞ্জিন হেড', 'সিলিন্ডার হেড'], part: 'Engine Cylinder Head' },
    { keys: ['headlight', 'হেডলাইট'], part: 'Headlight Unit' },
    { keys: ['injection pump', 'ফুয়েল পাম্প'], part: 'Fuel Injection Pump' },
    { keys: ['piston', 'পিস্টন'], part: 'Piston & Ring Kit' },
    { keys: ['turbo', 'টার্বো'], part: 'Turbocharger' },
    { keys: ['fuel tank', 'ট্যাংক'], part: 'Fuel Tank Shell' },
  ];

  // Vehicle machine-type clue without explicit brand yet (e.g. "আমার বাইকের চেইন স্প্রকেট লাগবে")
  if (!next.machineType) {
    if (q.includes('বাইক') || q.includes('মোটরসাইকেল') || /\b(bike|motorcycle)\b/i.test(q)) {
      next.machineType = 'motorcycles';
    } else if (q.includes('গাড়ি') || q.includes('গাড়ি') || /\b(car|sedan|microbus)\b/i.test(q)) {
      next.machineType = 'cars';
    }
  }

  for (const pr of partRules) {
    if (pr.keys.some((k) => q.includes(k))) {
      next.partName = pr.part;
      break;
    }
  }

  const oemMatch = message.match(/\b([A-Z0-9]{2,6}-[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,4})?)\b/i);
  if (oemMatch && !/fz-?s/i.test(oemMatch[1]) && !/di-?35/i.test(oemMatch[1]) && !/df-?12/i.test(oemMatch[1])) {
    next.partNumber = oemMatch[1].toUpperCase();
  }

  // Condition (supports Bangla, Banglish "notun", "puraton", and English)
  if (/\b(new|oem|genuine|brand\s*new|notun)\b/i.test(q) || q.includes('নতুন') || q.includes('আসল')) {
    next.condition = 'new';
  } else if (/\b(used|reconditioned|second\s*hand|puraton|recondition)\b/i.test(q) || q.includes('ব্যবহৃত') || q.includes('রিকন্ডিশন') || q.includes('পুরাতন')) {
    next.condition = 'used';
  } else if (/\b(any|both|either|jekono)\b/i.test(q) || q.includes('চলবে') || q.includes('যেকোনো') || q.includes('দুটোই')) {
    next.condition = 'any';
  }

  const budgetMatch = message.match(/(?:৳|bdt|tk|taka|টাকা)?\s*(\d{3,6})\s*(?:tk|taka|bdt|টাকা)/i);
  if (budgetMatch) {
    next.budget = budgetMatch[1];
  }

  return next;
}

/**
 * Strict, honest demo catalog matcher
 */
export function searchDemoCatalogStrictly(inquiry, products = []) {
  const brandLow = (inquiry.brand || '').toLowerCase();
  const modelLow = (inquiry.model || '').toLowerCase();
  const partLow = (inquiry.partName || '').toLowerCase();
  const partNumLow = (inquiry.partNumber || '').toLowerCase();

  return products.filter((p) => {
    if (partNumLow && p.partNumber?.toLowerCase() === partNumLow) return true;
    if (inquiry.condition === 'new' && p.condition !== 'new') return false;
    if (inquiry.condition === 'used' && p.condition !== 'used') return false;
    if (inquiry.budget && p.price > Number(inquiry.budget)) return false;
    if (brandLow && p.brand?.toLowerCase() !== brandLow) return false;

    if (modelLow) {
      const pModel = (p.model || '').toLowerCase();
      const pSpecs = JSON.stringify(p.specifications || {}).toLowerCase();
      const modelFits =
        pModel.includes(modelLow) ||
        modelLow.includes(pModel) ||
        (modelLow.includes('fz') && pModel.includes('fz')) ||
        pSpecs.includes(modelLow);
      if (!modelFits) return false;
    }

    if (partLow) {
      const haystack = `${p.name} ${p.nameBn || ''} ${p.subsystem} ${p.description}`.toLowerCase();
      if (partLow.includes('brake')) return haystack.includes('brake');
      if (partLow.includes('chain') || partLow.includes('sprocket')) return haystack.includes('chain') || haystack.includes('sprocket');
      if (partLow.includes('clutch')) return haystack.includes('clutch');
      if (partLow.includes('horn')) return haystack.includes('horn');
      if (partLow.includes('oil filter')) return haystack.includes('oil filter');
      if (partLow.includes('air filter')) return haystack.includes('air filter');
      if (partLow.includes('hydraulic')) return haystack.includes('hydraulic');
      if (partLow.includes('headlight')) return haystack.includes('headlight');
      if (partLow.includes('cylinder head')) return haystack.includes('head') && !haystack.includes('headlight');
      if (partLow.includes('injection pump')) return haystack.includes('injection pump');
      if (partLow.includes('piston')) return haystack.includes('piston');
      if (partLow.includes('turbo')) return haystack.includes('turbo');
      if (partLow.includes('fuel tank')) return haystack.includes('fuel tank');
    }

    return true;
  });
}

/**
 * Stateful Conversational Meku Response -> Live POST /api/v1/ai/chat with offline demo fallback
 */
export async function sendAssistantMessage({
  message,
  inquiryState = EMPTY_INQUIRY,
  vehicleContext = {},
  language = 'bn',
  products = [],
  conversationHistory = [],
}) {
  // Attempt live Node/MySQL backend API first when running inside browser
  if (typeof window !== 'undefined') {
    try {
      const apiRes = await apiRequest('/ai/chat', {
        method: 'POST',
        body: { message, inquiryState, vehicleContext, language, conversationHistory },
        timeoutMs: 8000,
      });
      if (apiRes?.success && apiRes?.data) {
        return apiRes.data;
      }
    } catch {
      // Fall back transparently to local demo catalog state machine when offline
    }
  }

  await delay(450);

  const q = (message || '').toLowerCase().trim();
  const isBangla = language === 'bn';
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Offline safety-first guard for critical brake failure & overheating
  if (
    /(ব্রেক ফেল|brake fail|no brakes?|zero brakes?)/i.test(q) ||
    (/(ব্রেক|brake)/i.test(q) && /(কাজ করছে না|কাজ করে না|ধরছে না|kaj korche na|not working|dhore na)/i.test(q))
  ) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'not-found',
      severity: 'critical',
      updatedInquiry: { ...inquiryState, activeTopicId: 'brake_failure', symptomSeverity: 'critical' },
      textBn:
        'এটা খুবই গুরুত্বপূর্ণ **safety issue**। গাড়ি চালানো বন্ধ রাখুন। গাড়ি চলন্ত অবস্থায় থাকলে accelerator ছেড়ে নিরাপদভাবে ধীরে থামার চেষ্টা করুন এবং নিরাপদ জায়গায় গাড়ি সরান। ব্রেক পেডেল কি একেবারে নিচে চলে যাচ্ছে, নাকি চাপ দিলে শক্ত লাগছে? কোনো brake warning light জ্বলছে?',
      textEn:
        'This is a **critical safety emergency** — do NOT continue driving. Release the accelerator, slow down safely, and pull completely off the road. Does the brake pedal sink to the floor or feel rock-hard? Is any brake warning light on?',
      recommendedProducts: [],
      suggestedActions: [{ label: isBangla ? 'গ্যারেজ খুঁজুন' : 'Browse Garages', to: '/garages' }],
      time: timestamp,
    };
  }
  if (/(ওভারহিট|overheat|গরম হয়ে যাচ্ছে|গরম হয়ে যাচ্ছে|gorom hoye)/i.test(q)) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'not-found',
      severity: 'critical',
      updatedInquiry: { ...inquiryState, activeTopicId: 'engine_overheating', symptomSeverity: 'critical' },
      textBn:
        'ইঞ্জিন গরম হয়ে যাওয়া **জরুরি সতর্কতা** — গাড়ি নিরাপদ জায়গায় থামিয়ে ইঞ্জিন বন্ধ রাখুন ও ঠান্ডা হতে দিন। **গরম অবস্থায় কখনো রেডিয়েটর ক্যাপ খুলবেন না।** জ্যামে দাঁড়ালে বেশি হচ্ছে, নাকি চলন্ত অবস্থায়ও?',
      textEn:
        'Overheating is a **critical warning** — pull over safely, turn off the engine, and let it cool. **NEVER open a hot radiator cap.** Does this happen mainly in traffic or while moving steadily?',
      recommendedProducts: [],
      suggestedActions: [{ label: isBangla ? 'গ্যারেজ খুঁজুন' : 'Browse Garages', to: '/garages' }],
      time: timestamp,
    };
  }

  // Friendly Greeting
  if (/^(hi|hello|hey|assalamu|salam|হ্যালো|হাই|সালাম|আসসালামু)/i.test(q) && q.split(/\s+/).length <= 6) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'greeting',
      updatedInquiry: { ...EMPTY_INQUIRY, ...inquiryState },
      textBn: 'আসসালামু আলাইকুম! আমি মেকু (Meku)। আপনার গাড়ি বা বাইকের কোন পার্টসটি খুঁজে দিচ্ছি?',
      textEn: "Hello! I'm Meku, your PartsBondhu mechanic. What part are you looking for today?",
      quickReplies: isBangla
        ? ['Yamaha FZ er brake pad lagbe.', 'আমার Toyota Axio 2015 এর brake pad লাগবে।']
        : ['I need Yamaha FZ brake pad.', 'Looking for Toyota Axio 2015 brake pad'],
      recommendedProducts: [],
      suggestedActions: [],
      time: timestamp,
    };
  }

  // Educational query (OEM vs Aftermarket) — never hijack active condition quick-replies like "New OEM Only"
  const isEducationalOemQuery =
    (q.includes('difference') || q.includes('vs') || q.includes('aftermarket') || q.includes('পার্থক্য') || q.includes('নতুন বনাম')) ||
    (q.includes('oem') && !q.includes('only') && !inquiryState?.partName);
  if (isEducationalOemQuery) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'speaking',
      updatedInquiry: inquiryState,
      textBn:
        'মেকু পরামর্শ — **OEM বনাম আফটারমার্কেট ও রিকন্ডিশন্ড পার্টস**:\n\n• **Genuine OEM:** গাড়ির মূল কোম্পানির মাপ অনুযায়ী তৈরি। ব্রেক প্যাড, ক্লাচ প্লেট ও টাইমিং পার্টসের জন্য সবচেয়ে নিরাপদ।\n• **মানসম্মত আফটারমার্কেট:** Brembo, Denso, NGK বা Rolon ব্র্যান্ডের পার্টস সাশ্রয়ী দামে ভালো কাজ দেয়।\n• **গ্রেড-এ রিকন্ডিশন্ড:** ধোলাইখাল থেকে আসা জাপানি রিকন্ডিশন্ড হেডলাইট বা ইঞ্জিন হেড কেনার আগে অবশ্যই টেস্টিং ও ওয়ারেন্টি দেখে নেবেন।',
      textEn:
        'Meku Advisory — **OEM vs. Aftermarket vs. Reconditioned**:\n\n• **Genuine OEM:** Factory-spec tolerance parts (Yamaha, Toyota, Honda Genuine). Best for brakes, clutches & timing.\n• **Tier-1 Aftermarket:** Trusted brands like Brembo, Denso, NGK & Rolon offer dependable value.\n• **Grade-A Reconditioned:** Popular in Dholairkhal for headlights & cylinder heads — always verify testing & warranty.',
      recommendedProducts: [],
      suggestedActions: [
        { label: isBangla ? 'নতুন OEM পার্টস দেখুন' : 'Browse Genuine OEM', to: '/marketplace?condition=new' },
        { label: isBangla ? 'ব্যবহৃত / রিকন্ডিশন্ড দেখুন' : 'Browse Reconditioned', to: '/marketplace?condition=used' },
      ],
      time: timestamp,
    };
  }

  // Visual help prompt
  if (q.includes('ছবি') || q.includes('identify') || q.includes('photo')) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'speaking',
      updatedInquiry: inquiryState,
      textBn:
        'নিচের **ছবি আপলোড (Camera)** বাটনে ক্লিক করে আপনার পার্টসটির ছবি দিন। ছবি দেখে গাড়ির মডেল লিখলে আমি ডেমো ক্যাটালগ থেকে মিলিয়ে দেখব।',
      textEn:
        'Tap the **Upload Image** button below and attach a photo of your spare part along with a short note so I can run demo identification.',
      recommendedProducts: [],
      suggestedActions: [{ label: isBangla ? 'ক্যাটালগ ব্রাউজ করুন' : 'Open Hierarchical Catalog', to: '/categories' }],
      time: timestamp,
    };
  }

  const baseline = {
    ...inquiryState,
    brand: inquiryState.brand || vehicleContext.brand || '',
    model: inquiryState.model || vehicleContext.model || '',
    year: inquiryState.year || vehicleContext.year || '',
  };
  const updated = extractInquirySlots(message, baseline);
  const hasSearchIntent = Boolean(updated.partName || updated.brand || updated.partNumber);

  // Ask ONLY the necessary missing slots cleanly, one at a time
  if (hasSearchIntent && !updated.partNumber) {
    // Missing Brand first when user didn't specify a vehicle brand (e.g., "আমার বাইকের চেইন স্প্রকেট লাগবে")
    if (!updated.brand) {
      const quickBrands =
        updated.machineType === 'cars'
          ? ['Toyota Axio 2015', 'Toyota Allion 2016']
          : ['Yamaha FZ V2', 'Honda CB Shine', 'Bajaj Pulsar 150'];
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: true,
        outcomeState: 'speaking',
        updatedInquiry: updated,
        textBn: `ঠিক আছে! আপনার ${updated.machineType === 'cars' ? 'গাড়ির' : 'বাইকের'} ব্র্যান্ড আর মডেলটা বলবেন? (যেমন: ${quickBrands[0]})`,
        textEn: `Got it! Which brand and model is your ${updated.machineType === 'cars' ? 'car' : 'motorcycle'}? (For example: ${quickBrands[0]})`,
        quickReplies: quickBrands,
        recommendedProducts: [],
        suggestedActions: [],
        time: timestamp,
      };
    }

    // Missing Model or Year (also ask year when only broad FZ family was mentioned)
    if ((!updated.model && !updated.year) || (updated.model === 'FZ' && !updated.year)) {
      const brandLabel = updated.brand || (isBangla ? 'গাড়ি/বাইক' : 'vehicle');
      const subjectLabel = updated.model === 'FZ' && updated.brand ? `${updated.brand} FZ` : brandLabel;
      const quickModels =
        brandLabel.toLowerCase() === 'yamaha'
          ? ['2022 model', 'FZ-S V2 (2018)', 'FZ-S V3']
          : brandLabel.toLowerCase() === 'toyota'
            ? ['Axio 2015', 'Allion 2016', 'Premio']
            : brandLabel.toLowerCase() === 'honda'
              ? ['CB Shine (2019)', 'CB Hornet 160R']
              : ['Pulsar 150', 'DI 35 Tractor'];

      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: true,
        outcomeState: 'speaking',
        updatedInquiry: updated,
        textBn: `অবশ্যই! আপনার ${subjectLabel} কোন সালের বা কোন মডেল? (যেমন: ${quickModels[0]})`,
        textEn: `Sure! Could you tell me the model or year of your ${subjectLabel}? (For example: ${quickModels[0]})`,
        quickReplies: quickModels,
        recommendedProducts: [],
        suggestedActions: [],
        time: timestamp,
      };
    }

    // Ask Year if model was given without year (e.g., "I need an oil filter for Toyota Axio")
    if (updated.model && updated.model !== 'FZ' && !updated.year && !updated.condition && !/\b(new|used|notun|puraton)\b/i.test(q)) {
      const subjectLabel = `${updated.brand} ${updated.model}`.trim();
      const quickYears = updated.brand.toLowerCase() === 'toyota' ? ['2015 (নতুন পার্টস)', '2017'] : ['2022 model', '2020 (নতুন)'];
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: true,
        outcomeState: 'speaking',
        updatedInquiry: updated,
        textBn: `ঠিক আছে! আপনার ${subjectLabel} গাড়ি/বাইকটি কোন সালের মডেল?`,
        textEn: `Sure! Could you tell me the model year of your ${subjectLabel}?`,
        quickReplies: quickYears,
        recommendedProducts: [],
        suggestedActions: [],
        time: timestamp,
      };
    }

    // Optional Condition step ONLY if condition wasn't provided yet AND brand could have used vs new options
    // If user already supplied year/model & wants fast lookup OR already mentioned new/used, search cleanly;
    // Otherwise ask natural 1-line condition clarification when relevant (e.g. Yamaha / Toyota)
    if (!updated.condition) {
      const targetDesc = `${updated.brand || ''} ${updated.model || ''} ${updated.year || ''}`.trim();
      const partLabel = updated.partName || (isBangla ? 'পার্টস' : 'part');
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: true,
        outcomeState: 'speaking',
        updatedInquiry: updated,
        textBn: `বুঝেছি — ${targetDesc}-এর ${partLabel}। আপনি কি নতুন (New OEM) পার্টস খুঁজছেন, নাকি ব্যবহৃত (Used/Reconditioned) হলেও চলবে?`,
        textEn: `Understood — ${partLabel} for ${targetDesc}. Do you need a brand new OEM part, or is used/reconditioned also okay?`,
        quickReplies: isBangla
          ? ['নতুন পার্টস চাই', 'ব্যবহৃত / রিকন্ডিশন্ড', 'যেকোনোটি চলবে']
          : ['New OEM Only', 'Used / Reconditioned', 'Either New or Used'],
        recommendedProducts: [],
        suggestedActions: [],
        time: timestamp,
      };
    }
  }

  // Search existing Demo Catalog honestly
  if (hasSearchIntent) {
    const matches = searchDemoCatalogStrictly(updated, products);
    const targetDesc = `${updated.brand || ''} ${updated.model || ''} ${updated.year || ''}`.trim();

    if (matches.length > 0) {
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: true,
        outcomeState: 'success',
        updatedInquiry: { ...EMPTY_INQUIRY, brand: updated.brand, model: updated.model, year: updated.year, machineType: updated.machineType },
        textBn: `বুঝেছি! আমাদের ডেমো ক্যাটালগে আপনার **${targetDesc}**-এর জন্য **${matches.length}টি** উপযুক্ত পার্টস পাওয়া গেছে। নিচের কার্ড থেকে বিস্তারিত দেখে অর্ডার নিশ্চিত করতে পারবেন।`,
        textEn: `Found **${matches.length}** matching listing(s) in our frontend demo catalog for **${targetDesc}**. Review compatibility below and confirm before adding to cart.`,
        recommendedProducts: matches.map((p) => ({
          ...p,
          aiFitmentNote: `Matched in Demo Catalog for ${p.brand.toUpperCase()} ${p.model} (${p.condition === 'new' ? 'New OEM' : 'Grade-A Used'})`,
        })),
        suggestedActions: [
          {
            label: isBangla ? 'মার্কেটপ্লেসে আরও দেখুন' : 'View More in Marketplace',
            to: `/marketplace?search=${encodeURIComponent(updated.brand || updated.partName || '')}`,
          },
        ],
        time: timestamp,
      };
    }

    // Honest No-Match explanation (Zero invented prices/sellers/compatibility!)
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: true,
      outcomeState: 'not-found',
      updatedInquiry: { ...EMPTY_INQUIRY, brand: updated.brand, model: updated.model, year: updated.year, machineType: updated.machineType },
      textBn:
        `দুঃখিত, আমাদের বর্তমান ডেমো ক্যাটালগে **${targetDesc}**-এর জন্য **${updated.partName || 'এই পার্টস'}** তালিকাভুক্ত নেই। ভুল তথ্য বা অনুমান করা ফিটমেন্ট না দেখিয়ে আমি পরামর্শ দেব আমাদের **Rare Parts Request** ব্যবহার করতে—তাহলে ধোলাইখাল ও বংশালের আসল দোকানদাররা সরাসরি দাম জানাবে।`,
      textEn:
        `Sorry — our current frontend demo catalog does not list a verified **${updated.partName || 'part'}** for **${targetDesc}**. Rather than guessing compatibility or inventing prices, I recommend submitting a **Rare Parts Request** so verified Bangshal and Dholairkhal merchants can send direct quotes.`,
      recommendedProducts: [],
      suggestedActions: [
        { label: isBangla ? 'বিরল পার্টস রিকোয়েস্ট পাঠান' : 'Submit Rare Parts Request', to: '/rare-parts-request' },
        { label: isBangla ? 'ভেরিফায়েড দোকান খুঁজুন' : 'Find Verified Shops', to: '/shops' },
      ],
      safetyNotice: 'Honest Demo Catalog Result: Zero unverified stock or compatibility fabricated.',
      time: timestamp,
    };
  }

  return {
    id: `meku-${Date.now()}`,
    sender: 'ai',
    isDemo: true,
    outcomeState: 'speaking',
    updatedInquiry: updated,
    textBn: 'আপনি কোন গাড়ি বা বাইকের পার্টস খুঁজছেন? যেমন: *"Yamaha FZ er brake pad lagbe"* অথবা *"Toyota Axio 2015 brake pad"* লিখুন।',
    textEn: 'Which car or motorcycle part are you looking for? For example, try *"Yamaha FZ er brake pad lagbe"* or *"Toyota Axio 2015 brake pad"*.',
    quickReplies: isBangla
      ? ['Yamaha FZ er brake pad lagbe.', 'Honda CB Shine-এর chain sprocket কোথায় পাব?']
      : ['Yamaha FZ er brake pad lagbe.', 'What is the difference between OEM and aftermarket parts?'],
    recommendedProducts: [],
    suggestedActions: [{ label: isBangla ? 'সব পার্টস দেখুন' : 'Browse Marketplace', to: '/marketplace' }],
    time: timestamp,
  };
}

/**
 * Simulated Image Identification Endpoint -> Future POST /api/v1/ai/vision-identify
 */
export async function identifyPartFromImage({ file = null, fileName = '', notes = '', language = 'bn', products = [] }) {
  if (typeof window !== 'undefined' && file) {
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('notes', notes || '');
      fd.append('language', language);
      const apiRes = await apiRequest('/ai/vision-identify', {
        method: 'POST',
        body: fd,
        timeoutMs: 8000,
      });
      if (apiRes?.success && apiRes?.data) {
        return {
          id: `meku-img-${Date.now()}`,
          sender: 'ai',
          ...apiRes.data,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
      }
    } catch {
      // Fall back to offline preview flow
    }
  }

  await delay(950);

  const combined = `${fileName} ${notes}`.toLowerCase();
  let matched = [];
  let detectedLabel = '';

  if (combined.includes('brake') || combined.includes('pad') || combined.includes('caliper')) {
    detectedLabel = 'Disc Brake Pad Assembly (Demo Visual Estimate)';
    matched = products.filter((p) => p.id === 'pb-001');
  } else if (combined.includes('chain') || combined.includes('sprocket')) {
    detectedLabel = 'Chain & Sprocket Kit (Demo Visual Estimate)';
    matched = products.filter((p) => p.id === 'pb-006');
  } else if (combined.includes('clutch')) {
    detectedLabel = 'Wet Multi-Plate Clutch Kit (Demo Visual Estimate)';
    matched = products.filter((p) => p.id === 'pb-002');
  } else if (combined.includes('head') || combined.includes('piston') || combined.includes('engine')) {
    detectedLabel = 'Engine Cylinder Head / Valvetrain (Demo Visual Estimate)';
    matched = products.filter((p) => p.id === 'pb-007');
  }

  const found = matched.length > 0;

  return {
    id: `meku-img-${Date.now()}`,
    sender: 'ai',
    isDemo: true,
    isVisionDemo: true,
    outcomeState: found ? 'success' : 'not-found',
    textBn: found
      ? `ডেমো ভিশন প্রিভিউ: ছবি ও নোটের ভিত্তিতে এটি **${detectedLabel}**-এর মতো মনে হচ্ছে। আসল ইমেজ রিকগনিশন ব্যাকএন্ড API যুক্ত হলে চালু হবে—কেনার আগে OEM নম্বর মিলিয়ে নেবেন।`
      : `ডেমো ভিশন প্রিভিউ: ছবিটি (**${fileName || 'Part Photo'}**) গ্রহণ করেছি। এই ফ্রন্টএন্ড ডেমোতে লাইভ ইমেজ রিকগনিশন যুক্ত নেই—নিচের **Rare Parts Request**-এ ছবিটি পাঠালে অভিজ্ঞ বিক্রেতারা সহজে চিনে অফার দেবেন।`,
    textEn: found
      ? `Demo Visual Estimate: Based on your image metadata/note ("${notes || fileName}"), this matches a **${detectedLabel}**. Real Vision AI awaits backend API connection.`
      : `Demo Visual Preview: Photo received (**${fileName || 'Part Photo'}**). Live vision recognition awaits backend API integration — use **Rare Parts Request** to get direct merchant identification.`,
    recommendedProducts: matched.map((m) => ({
      ...m,
      aiFitmentNote: 'Simulated visual demo preview — confirm OEM fitment before cart confirmation.',
    })),
    suggestedActions: [
      { label: language === 'bn' ? 'ছবিসহ Rare Parts Request পাঠান' : 'Submit Photo to Rare Parts Network', to: '/rare-parts-request' },
    ],
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

/**
 * Simulated Voice Fallback Samples -> Future POST /api/v1/ai/speech-to-text
 */
export async function transcribeVoiceInput({ language = 'bn', sampleIndex = 0 }) {
  await delay(250);
  const samplesBn = [
    'Yamaha FZ er brake pad lagbe.',
    'আমার Toyota Axio 2015 এর brake pad লাগবে।',
    'Honda CB Shine-এর chain sprocket কোথায় পাব?',
  ];
  const samplesEn = [
    'I need a rear brake pad for Yamaha FZ-S V2 2018',
    'What is the difference between OEM and aftermarket parts?',
    'Find hydraulic lift pump for Sonalika DI 35 tractor',
  ];
  const pool = language === 'bn' ? samplesBn : samplesEn;
  return {
    isDemo: true,
    transcript: pool[sampleIndex % pool.length],
  };
}
