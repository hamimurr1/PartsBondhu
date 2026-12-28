/**
 * Frontend Bangladesh Mobile Phone Validator & Normalizer
 * Mirrors backend/src/utils/phoneValidation.js strictly so client & server enforce identical rules.
 * Backend remains the authoritative validation layer.
 */

const BD_PHONE_ALLOWED_CHARS = /^\+?[0-9\s\-()]+$/;
const BD_LOCAL_REGEX = /^01[3-9]\d{8}$/;
const BD_INTL_REGEX = /^8801[3-9]\d{8}$/;

function hasValidSeparatorsAndParens(trimmed) {
  if (/[\s\-]{2,}/.test(trimmed) || /^\+[\s\-]/.test(trimmed) || /[\s\-]$/.test(trimmed)) {
    return false;
  }
  let depth = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '(') {
      if (depth > 0) return false;
      if (trimmed[i + 1] === ')' || trimmed[i + 1] === undefined) return false;
      if (i > 0 && trimmed[i - 1] === '-') return false;
      depth += 1;
    } else if (ch === ')') {
      if (depth === 0) return false;
      if (i > 0 && trimmed[i - 1] === '-') return false;
      depth -= 1;
    }
  }
  return depth === 0;
}

export const BD_PHONE_ERROR_EN =
  'Please enter a valid Bangladeshi mobile number (e.g., 017XXXXXXXX, +88017XXXXXXXX, or 88017XXXXXXXX).';
export const BD_PHONE_ERROR_BN =
  'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX, +88017XXXXXXXX, বা 88017XXXXXXXX)।';

export function validateBangladeshiPhone(rawPhone) {
  if (rawPhone === null || rawPhone === undefined || String(rawPhone).trim() === '') {
    return {
      valid: false,
      reason: 'empty',
      canonical: null,
      local: null,
      e164: null,
      errorEn: BD_PHONE_ERROR_EN,
      errorBn: BD_PHONE_ERROR_BN,
      error: `${BD_PHONE_ERROR_EN} (${BD_PHONE_ERROR_BN})`,
    };
  }

  const trimmed = String(rawPhone).trim();
  if (!BD_PHONE_ALLOWED_CHARS.test(trimmed)) {
    const errorEn = `Phone number cannot contain letters or invalid symbols. ${BD_PHONE_ERROR_EN}`;
    const errorBn = `মোবাইল নম্বরে অক্ষর বা অবৈধ চিহ্ন থাকতে পারবে না। ${BD_PHONE_ERROR_BN}`;
    return { valid: false, reason: 'invalid_characters', canonical: null, local: null, e164: null, errorEn, errorBn, error: `${errorEn} (${errorBn})` };
  }

  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith('+'))) {
    return { valid: false, reason: 'malformed_plus', canonical: null, local: null, e164: null, errorEn: BD_PHONE_ERROR_EN, errorBn: BD_PHONE_ERROR_BN, error: `${BD_PHONE_ERROR_EN} (${BD_PHONE_ERROR_BN})` };
  }

  if (!hasValidSeparatorsAndParens(trimmed)) {
    const errorEn = `Phone number contains malformed punctuation or repeated separators. ${BD_PHONE_ERROR_EN}`;
    const errorBn = `মোবাইল নম্বরের ফরম্যাট সঠিক নয় (অসম্পূর্ণ বন্ধনী বা অতিরিক্ত হাইফেন/স্পেস)। ${BD_PHONE_ERROR_BN}`;
    return { valid: false, reason: 'malformed_format', canonical: null, local: null, e164: null, errorEn, errorBn, error: `${errorEn} (${errorBn})` };
  }

  const digits = trimmed.replace(/[^\d]/g, '');
  if (trimmed.startsWith('+') && !digits.startsWith('8801')) {
    const errorEn = 'International format must start with +8801 followed by 9 digits.';
    const errorBn = 'আন্তর্জাতিক ফরম্যাট অবশ্যই +8801 দিয়ে শুরু হয়ে মোট ১৩ ডিজিটের হতে হবে।';
    return { valid: false, reason: 'invalid_country_code', canonical: null, local: null, e164: null, errorEn, errorBn, error: `${errorEn} (${errorBn})` };
  }

  if (BD_LOCAL_REGEX.test(digits)) {
    return { valid: true, canonical: `88${digits}`, local: digits, e164: `+88${digits}`, errorEn: null, errorBn: null, error: null };
  }
  if (BD_INTL_REGEX.test(digits)) {
    return { valid: true, canonical: digits, local: digits.slice(2), e164: `+${digits}`, errorEn: null, errorBn: null, error: null };
  }

  let errorEn = BD_PHONE_ERROR_EN;
  let errorBn = BD_PHONE_ERROR_BN;
  if (digits.startsWith('01') && digits.length !== 11) {
    errorEn = `Bangladeshi mobile numbers starting with 01 must be exactly 11 digits (entered ${digits.length}).`;
    errorBn = `01 দিয়ে শুরু হওয়া বাংলাদেশি মোবাইল নম্বর অবশ্যই ১১ ডিজিটের হতে হবে (দিয়েছেন ${digits.length} ডিজিট)।`;
  } else if (digits.startsWith('8801') && digits.length !== 13) {
    errorEn = `Bangladeshi numbers with 880 must be exactly 13 digits (entered ${digits.length}).`;
    errorBn = `880 কোডসহ বাংলাদেশি মোবাইল নম্বর অবশ্যই ১৩ ডিজিটের হতে হবে (দিয়েছেন ${digits.length} ডিজিট)।`;
  } else if (digits.startsWith('01') || digits.startsWith('8801')) {
    errorEn = 'Invalid operator prefix. Allowed prefixes: 013, 014, 015, 016, 017, 018, or 019.';
    errorBn = 'অবৈধ অপারেটর প্রিফিক্স। অনুমোদিত: 013, 014, 015, 016, 017, 018, বা 019।';
  }

  return { valid: false, reason: 'invalid_format', canonical: null, local: null, e164: null, errorEn, errorBn, error: `${errorEn} (${errorBn})` };
}
