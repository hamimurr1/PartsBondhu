import { AppError } from '../utils/apiResponse.js';

export function validateChatInput(body = {}) {
  const message = String(body.message || '').trim();
  if (!message) {
    throw new AppError('Message text is required.', 400, 'VALIDATION_ERROR');
  }
  return {
    message,
    inquiryState: body.inquiryState || {},
    vehicleContext: body.vehicleContext || {},
    language: body.language === 'en' ? 'en' : 'bn',
  };
}

export function validateTtsInput(body = {}) {
  const text = String(body.text || '').trim();
  if (!text) {
    throw new AppError('Text is required for speech synthesis.', 400, 'VALIDATION_ERROR');
  }
  if (text.length > 2000) {
    throw new AppError('Text exceeds maximum TTS length of 2000 characters.', 400, 'VALIDATION_ERROR');
  }
  return {
    text,
    lang: body.lang === 'en' || body.lang === 'en-US' || body.lang === 'en-BD' ? 'en' : 'bn-BD',
  };
}
