import crypto, { webcrypto } from 'node:crypto';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';

// Ensure Web Crypto API exists on older Node runtimes (e.g. Node 18) where msedge-tts
// calls bare global `crypto.getRandomValues` and `crypto.subtle.digest`.
export function ensureWebCrypto(target = globalThis) {
  const hasWebCrypto =
    typeof target?.crypto?.getRandomValues === 'function' &&
    typeof target?.crypto?.subtle?.digest === 'function';
  if (!hasWebCrypto) {
    Object.defineProperty(target, 'crypto', {
      value: webcrypto,
      configurable: true,
      enumerable: true,
      writable: true,
    });
    return true;
  }
  return false;
}

ensureWebCrypto();

const audioCache = new Map();
const MAX_CACHE_ITEMS = 48;

// Voice configuration:
// - Bangla uses bn-BD-PradeepNeural (confirmed used in PartsBondhu-Defence-Video V1 pronunciation_dictionary.json).
// - NOTE: PartsBondhu-Defence-Video had NO English narration TTS voice (all 3 versions used Bangla-only narration).
//   Keeping existing en-IN-PrabhatNeural default until the user specifies a preferred English voice.
export const MEKU_VOICE_PROFILES = {
  bn: {
    voiceId: env.tts.banglaVoice || 'bn-BD-PradeepNeural',
    locale: 'bn-BD',
    gender: 'Male',
    provider: 'edge-neural',
    isGenuineBdBangla: true,
    rate: '-4%',
    pitch: '-1Hz',
    note: 'Bangladeshi Bengali Male neural voice (matches PartsBondhu-Defence-Video V1 voice ID, 96 kbps clarity + phonetic dictionary)',
  },
  en: {
    voiceId: env.tts.englishVoice || 'en-IN-PrabhatNeural',
    locale: 'en-IN',
    gender: 'Male',
    provider: 'edge-neural',
    isGenuineBdBangla: false,
    rate: '-3%',
    pitch: '+0Hz',
    note: 'South Asian Male English neural voice (96 kbps clarity; Defence Video contained no English TTS voice)',
  },
};

// Phonetic dictionary ported directly from PartsBondhu-Defence-Video/pronunciation_dictionary.json
// plus high-frequency inline English automotive terms so bn-BD-PradeepNeural articulates mixed speech clearly.
const BANGLA_PHONETIC_TERMS = [
  [/\bPartsBondhu\b/gi, 'পার্টসবন্ধু'],
  [/\bMeku\b/gi, 'মেকু'],
  [/\bSuper Admin\b/gi, 'সুপার অ্যাডমিন'],
  [/\bAdmin\b/gi, 'অ্যাডমিন'],
  [/\bJob Card\b/gi, 'জব কার্ড'],
  [/\bDashboard\b/gi, 'ড্যাশবোর্ড'],
  [/\bMarketplace\b/gi, 'মার্কেটপ্লেস'],
  [/\bSandbox\b/gi, 'স্যান্ডবক্স'],
  [/\bMySQL\b/gi, 'মাই এসকিউএল'],
  [/\bPDF\b/gi, 'পি-ডি-এফ'],
  [/\bOBD-II\b/gi, 'ও-বি-ডি টু'],
  [/\bOBD\b/gi, 'ও-বি-ডি'],
  [/\bABS\b/gi, 'এ-বি-এস'],
  [/\bEFI\b/gi, 'ই-এফ-আই'],
  [/\bECU\b/gi, 'ই-সি-ইউ'],
  [/\bAI\b/gi, 'এ-আই'],
  [/\bAC\b/g, 'এ-সি'],
  [/\bcoolant level\b/gi, 'কুল্যান্ট লেভেল'],
  [/\bcoolant\b/gi, 'কুল্যান্ট'],
  [/\boverheating\b/gi, 'ওভারহিটিং'],
  [/\bengine oil\b/gi, 'ইঞ্জিন অয়েল'],
  [/\bengine\b/gi, 'ইঞ্জিন'],
  [/\bbrake pad(s)?\b/gi, 'ব্রেক প্যাড'],
  [/\bbrake fluid\b/gi, 'ব্রেক ফ্লুইড'],
  [/\bbrake(s)?\b/gi, 'ব্রেক'],
  [/\bspark plug(s)?\b/gi, 'স্পার্ক প্লাগ'],
  [/\balternator\b/gi, 'অল্টারনেটর'],
  [/\bstarter motor\b/gi, 'স্টার্টার মোটর'],
  [/\bradiator\b/gi, 'রেডিয়েটর'],
  [/\bbattery\b/gi, 'ব্যাটারি'],
  [/\bclutch\b/gi, 'ক্লাচ'],
  [/\bgearbox\b/gi, 'গিয়ারবক্স'],
  [/\bsuspension\b/gi, 'সাসপেনশন'],
  [/\bchain\b/gi, 'চেইন'],
  [/\btyre(s)?\b/gi, 'টায়ার'],
  [/\bbelt\b/gi, 'বেল্ট'],
  [/\bfuse(s)?\b/gi, 'ফিউজ'],
  [/\bmechanic\b/gi, 'মেকানিক'],
  [/\bgarage\b/gi, 'গ্যারেজ'],
  [/\bservice\b/gi, 'সার্ভিস'],
  [/\bproblem\b/gi, 'প্রবলেম'],
  [/\bsound\b/gi, 'সাউন্ড'],
];

export function normalizeTextForSpeech(rawText, isBangla) {
  let clean = String(rawText || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/•/g, '')
    .replace(/\n+/g, '। ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (isBangla) {
    for (const [pattern, replacement] of BANGLA_PHONETIC_TERMS) {
      clean = clean.replace(pattern, replacement);
    }
    // Convert ASCII periods at end of Bangla clauses cleanly to Bangla danda for natural breath pauses
    clean = clean.replace(/।+/g, '। ');
  } else {
    clean = clean.replace(/।\s*/g, '. ');
  }

  return clean.replace(/\s{2,}/g, ' ').trim();
}

export function getVoiceMetadata() {
  return {
    provider: 'edge-neural',
    bangla: MEKU_VOICE_PROFILES.bn,
    english: MEKU_VOICE_PROFILES.en,
  };
}

/**
 * Synthesizes clear, broadcast-bitrate (96 kbps) male speech audio (MP3 Buffer) for Meku via msedge-tts.
 * Enforces strict language isolation: Bangla requests ALWAYS select bn-BD-PradeepNeural
 * (never silently substituting English), with phonetic transliteration for mixed Bangla-English terms.
 */
export async function synthesizeMekuSpeech({ text, lang = 'bn-BD' }) {
  const isBangla = /^bn/i.test(lang);
  const profile = isBangla ? MEKU_VOICE_PROFILES.bn : MEKU_VOICE_PROFILES.en;
  const cleanText = normalizeTextForSpeech(text, isBangla);

  if (!cleanText) {
    throw new AppError('Clean speech text is empty.', 400, 'EMPTY_TTS_TEXT');
  }

  const cacheKey = crypto
    .createHash('sha1')
    .update(`${profile.voiceId}|${profile.rate}|${profile.pitch}|96k|${cleanText}`)
    .digest('hex');

  if (audioCache.has(cacheKey)) {
    const entry = audioCache.get(cacheKey);
    return { buffer: entry.buffer, profile: entry.profile, cached: true, spokenText: cleanText };
  }

  const primaryVoiceId = profile.voiceId;
  const candidateVoices = isBangla
    ? [{ voiceId: primaryVoiceId, locale: profile.locale }]
    : [
        { voiceId: primaryVoiceId, locale: profile.locale },
        { voiceId: 'en-US-GuyNeural', locale: 'en-US' },
        { voiceId: 'en-GB-RyanNeural', locale: 'en-GB' },
      ];
  const uniqueCandidates = candidateVoices.filter(
    (item, idx, arr) => arr.findIndex((x) => x.voiceId === item.voiceId) === idx
  );

  let lastErr;

  for (const candidate of uniqueCandidates) {
    const attemptsForVoice = candidate.voiceId === primaryVoiceId ? 2 : 1;
    for (let attempt = 1; attempt <= attemptsForVoice; attempt += 1) {
      const tts = new MsEdgeTTS();
      try {
        await tts.setMetadata(candidate.voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(cleanText, {
          rate: profile.rate,
          pitch: profile.pitch,
        });
        const chunks = [];
        for await (const chunk of audioStream) {
          chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);
        if (!buffer.length) {
          throw new AppError(`TTS synthesis returned empty audio for ${candidate.voiceId}.`, 502, 'TTS_EMPTY_AUDIO');
        }

        const usedProfile =
          candidate.voiceId === primaryVoiceId
            ? profile
            : {
                ...profile,
                voiceId: candidate.voiceId,
                locale: candidate.locale,
                note: `Fallback male English neural voice (primary ${primaryVoiceId} stream dropped upstream)`,
              };

        if (audioCache.size >= MAX_CACHE_ITEMS) {
          const oldestKey = audioCache.keys().next().value;
          audioCache.delete(oldestKey);
        }
        audioCache.set(cacheKey, { buffer, profile: usedProfile });

        return { buffer, profile: usedProfile, cached: false, spokenText: cleanText };
      } catch (err) {
        lastErr = err;
        const isTransientStreamDrop = /Stream closed before the synthesis completed|ECONNRESET|socket hang up/i.test(
          String(err?.message || '')
        );
        if (isTransientStreamDrop) {
          if (attempt < attemptsForVoice) {
            await new Promise((r) => setTimeout(r, 350));
          }
          continue;
        }
        if (err instanceof AppError) throw err;
        throw new AppError(
          `Speech synthesis service unavailable for ${candidate.voiceId}: ${err.message}`,
          503,
          'TTS_PROVIDER_UNAVAILABLE'
        );
      } finally {
        try {
          tts.close();
        } catch {
          // ignore socket cleanup error
        }
      }
    }
  }

  throw new AppError(
    `Speech synthesis service unavailable for ${primaryVoiceId}: ${lastErr?.message || 'unknown error'}`,
    503,
    'TTS_PROVIDER_UNAVAILABLE'
  );
}
