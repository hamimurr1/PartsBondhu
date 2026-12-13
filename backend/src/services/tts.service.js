import crypto from 'node:crypto';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';

const audioCache = new Map();
const MAX_CACHE_ITEMS = 48;

export const MEKU_VOICE_PROFILES = {
  bn: {
    voiceId: env.tts.banglaVoice || 'bn-BD-PradeepNeural',
    locale: 'bn-BD',
    gender: 'Male',
    provider: 'edge-neural',
    isGenuineBdBangla: true,
    note: 'Bangladeshi Bengali Male neural voice (Dhaka pronunciation via Microsoft Edge Read Aloud)',
  },
  en: {
    voiceId: env.tts.englishVoice || 'en-IN-PrabhatNeural',
    locale: 'en-IN',
    gender: 'Male',
    provider: 'edge-neural',
    isGenuineBdBangla: false,
    note: 'South Asian Male English neural voice (natural warm male delivery)',
  },
};

export function getVoiceMetadata() {
  return {
    provider: 'edge-neural',
    bangla: MEKU_VOICE_PROFILES.bn,
    english: MEKU_VOICE_PROFILES.en,
  };
}

/**
 * Synthesizes natural male speech audio (MP3 Buffer) for Meku via msedge-tts.
 * Enforces strict language isolation: Bangla requests ALWAYS select bn-BD-PradeepNeural
 * (never silently substituting English).
 */
export async function synthesizeMekuSpeech({ text, lang = 'bn-BD' }) {
  const isBangla = /^bn/i.test(lang);
  const profile = isBangla ? MEKU_VOICE_PROFILES.bn : MEKU_VOICE_PROFILES.en;

  const cleanText = String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/•/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleanText) {
    throw new AppError('Clean speech text is empty.', 400, 'EMPTY_TTS_TEXT');
  }

  const cacheKey = crypto.createHash('sha1').update(`${profile.voiceId}::${cleanText}`).digest('hex');
  if (audioCache.has(cacheKey)) {
    return { buffer: audioCache.get(cacheKey), profile, cached: true };
  }

  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(profile.voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(cleanText);
    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) {
      throw new AppError(`TTS synthesis returned empty audio for ${profile.voiceId}.`, 502, 'TTS_EMPTY_AUDIO');
    }

    if (audioCache.size >= MAX_CACHE_ITEMS) {
      const oldestKey = audioCache.keys().next().value;
      audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, buffer);

    return { buffer, profile, cached: false };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      `Speech synthesis service unavailable for ${profile.voiceId}: ${err.message}`,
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
