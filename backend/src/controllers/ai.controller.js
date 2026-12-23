import { sendSuccess } from '../utils/apiResponse.js';
import { validateChatInput, validateTtsInput } from '../validators/ai.validator.js';
import { getProducts } from '../services/product.service.js';
import {
  getAiProviderCapabilities,
  handleAiChat,
  handleVisionIdentify,
  lookupCompatibility,
} from '../services/ai.service.js';
import { getVoiceMetadata, synthesizeMekuSpeech } from '../services/tts.service.js';

export async function chatController(req, res, next) {
  try {
    const input = validateChatInput(req.body);
    const reply = await handleAiChat({ ...input, actorUser: req.user || null });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Meku response generated against live MySQL catalog.',
      data: reply,
    });
  } catch (err) {
    return next(err);
  }
}

export async function aiPartsSearchController(req, res, next) {
  try {
    const result = await getProducts({
      search: req.query.q || req.query.search,
      partNumber: req.query.partNumber,
      brand: req.query.brand,
      model: req.query.model,
      condition: req.query.condition,
      limit: req.query.limit || 12,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'AI catalog search completed.',
      data: result.items,
      meta: result.pagination,
    });
  } catch (err) {
    return next(err);
  }
}

export async function compatibilityController(req, res, next) {
  try {
    const records = await lookupCompatibility({
      partId: req.query.partId,
      brand: req.query.brand,
      model: req.query.model,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Verified vehicle compatibility lookup.',
      data: records,
    });
  } catch (err) {
    return next(err);
  }
}

export async function visionIdentifyController(req, res, next) {
  try {
    const result = await handleVisionIdentify({
      file: req.file,
      notes: req.body?.notes,
      language: req.body?.language === 'en' ? 'en' : 'bn',
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: result.recommendedProducts?.length
        ? 'Part photo stored and matched using your provided notes against live MySQL inventory.'
        : 'Part photo uploaded safely; live computer vision awaits Vision API key configuration.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function speechToTextController(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Cloud ASR endpoint contract ready; browser Web Speech API / demo fallback active in Phase 1.',
    data: {
      isLiveCloudAsr: false,
      supportedLocales: ['bn-BD', 'en-US'],
      provider: 'awaiting-asr-provider',
    },
  });
}

export async function capabilitiesController(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'PartsBondhu Meku AI capabilities.',
    data: getAiProviderCapabilities(),
  });
}

export async function ttsVoicesController(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Available Meku male neural voice profiles.',
    data: getVoiceMetadata(),
  });
}

export async function ttsSynthesizeController(req, res, next) {
  try {
    const { text, lang } = validateTtsInput(req.body);
    const { buffer, profile, cached } = await synthesizeMekuSpeech({ text, lang });

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('X-Voice-Id', profile.voiceId);
    res.setHeader('X-Voice-Locale', profile.locale);
    res.setHeader('X-Voice-Gender', profile.gender);
    res.setHeader('X-Voice-Provider', profile.provider);
    res.setHeader('X-Voice-Cache', cached ? 'HIT' : 'MISS');
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
}
