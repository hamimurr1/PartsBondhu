/**
 * Authoritative Bangladesh Mobile Phone Validator & Normalizer
 *
 * Accepted formats:
 *   - 01XXXXXXXXX       (11 digits, local format, operator prefix 013-019)
 *   - 8801XXXXXXXXX     (13 digits, country code without plus)
 *   - +8801XXXXXXXXX    (13 digits with leading +)
 *
 * Benign visual separators (spaces or hyphens) between digit groups are allowed
 * when the resulting digits strictly match one of the exact formats above.
 * Alphabetic characters, extra digits (e.g. 12-digit local numbers), invalid prefixes,
 * or malformed punctuation are strictly rejected — never silently truncated.
 */

const BD_PHONE_ALLOWED_CHARS = /^\+?[0-9\s\-()]+$/;
const BD_LOCAL_REGEX = /^01[3-9]\d{8}$/;
const BD_INTL_REGEX = /^8801[3-9]\d{8}$/;

function hasValidSeparatorsAndParens(trimmed) {
  // Disallow consecutive spaces/hyphens, leading separator right after '+', or trailing separator
  if (/[\s\-]{2,}/.test(trimmed) || /^\+[\s\-]/.test(trimmed) || /[\s\-]$/.test(trimmed)) {
    return false;
  }
  // Strict balanced, non-nested, non-empty parentheses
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
  'অনুগ্রহ করে একটি সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX, +88017XXXXXXXX, অথবা 88017XXXXXXXX)।';
export const BD_PHONE_ERROR_COMBINED = `${BD_PHONE_ERROR_EN} / ${BD_PHONE_ERROR_BN}`;

/**
 * Validates and normalizes a Bangladeshi mobile number.
 * Returns { valid, canonical, local, e164, errorEn, errorBn, error }.
 */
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
      error: BD_PHONE_ERROR_COMBINED,
    };
  }

  const trimmed = String(rawPhone).trim();

  // Reject letters or unexpected symbols (never strip letters silently)
  if (!BD_PHONE_ALLOWED_CHARS.test(trimmed)) {
    return {
      valid: false,
      reason: 'invalid_characters',
      canonical: null,
      local: null,
      e164: null,
      errorEn: 'Phone number cannot contain letters or invalid symbols. ' + BD_PHONE_ERROR_EN,
      errorBn: 'মোবাইল নম্বরে অক্ষর বা অবৈধ চিহ্ন থাকতে পারবে না। ' + BD_PHONE_ERROR_BN,
      error: `Phone number cannot contain letters or invalid symbols. ${BD_PHONE_ERROR_EN} / ${BD_PHONE_ERROR_BN}`,
    };
  }

  // Reject multiple '+' signs or '+' not at the start
  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith('+'))) {
    return {
      valid: false,
      reason: 'malformed_plus',
      canonical: null,
      local: null,
      e164: null,
      errorEn: BD_PHONE_ERROR_EN,
      errorBn: BD_PHONE_ERROR_BN,
      error: BD_PHONE_ERROR_COMBINED,
    };
  }

  // Reject unmatched parentheses, repeated dashes/spaces, or malformed separators
  if (!hasValidSeparatorsAndParens(trimmed)) {
    return {
      valid: false,
      reason: 'malformed_format',
      canonical: null,
      local: null,
      e164: null,
      errorEn: 'Phone number contains malformed punctuation or repeated separators. ' + BD_PHONE_ERROR_EN,
      errorBn: 'মোবাইল নম্বরের ফরম্যাট সঠিক নয় (অসম্পূর্ণ বন্ধনী বা অতিরিক্ত হাইফেন/স্পেস)। ' + BD_PHONE_ERROR_BN,
      error: `Phone number contains malformed punctuation or repeated separators. ${BD_PHONE_ERROR_EN} / ${BD_PHONE_ERROR_BN}`,
    };
  }

  // Reject local '01...' numbers that erroneously include a leading '+'
  const digits = trimmed.replace(/[^\d]/g, '');
  if (trimmed.startsWith('+') && !digits.startsWith('8801')) {
    return {
      valid: false,
      reason: 'invalid_country_code',
      canonical: null,
      local: null,
      e164: null,
      errorEn: 'International format must start with +8801 followed by 9 digits.',
      errorBn: 'আন্তর্জাতিক ফরম্যাট অবশ্যই +8801 দিয়ে শুরু হয়ে মোট ১৩ ডিজিটের হতে হবে।',
      error: 'International format must start with +8801 followed by 9 digits. / ' + BD_PHONE_ERROR_BN,
    };
  }

  // Local 11-digit format: 01[3-9]XXXXXXXX
  if (BD_LOCAL_REGEX.test(digits)) {
    return {
      valid: true,
      canonical: `88${digits}`, // Matches existing users.normalized_phone convention
      local: digits,
      e164: `+88${digits}`,
      errorEn: null,
      errorBn: null,
      error: null,
    };
  }

  // International 13-digit format: 8801[3-9]XXXXXXXX
  if (BD_INTL_REGEX.test(digits)) {
    return {
      valid: true,
      canonical: digits,
      local: digits.slice(2),
      e164: `+${digits}`,
      errorEn: null,
      errorBn: null,
      error: null,
    };
  }

  // Provide specific, helpful length/prefix error reasons
  let reason = 'invalid_format';
  let errorEn = BD_PHONE_ERROR_EN;
  let errorBn = BD_PHONE_ERROR_BN;

  if (digits.startsWith('01') && digits.length !== 11) {
    reason = digits.length < 11 ? 'too_short' : 'too_long';
    errorEn = `Bangladeshi mobile numbers starting with 01 must be exactly 11 digits (you entered ${digits.length}).`;
    errorBn = `01 দিয়ে শুরু হওয়া বাংলাদেশি মোবাইল নম্বর অবশ্যই ১১ ডিজিটের হতে হবে (আপনি দিয়েছেন ${digits.length} ডিজিট)।`;
  } else if (digits.startsWith('8801') && digits.length !== 13) {
    reason = digits.length < 13 ? 'too_short' : 'too_long';
    errorEn = `Bangladeshi numbers with country code 880 must be exactly 13 digits (you entered ${digits.length}).`;
    errorBn = `880 কোডসহ বাংলাদেশি মোবাইল নম্বর অবশ্যই ১৩ ডিজিটের হতে হবে (আপনি দিয়েছেন ${digits.length} ডিজিট)।`;
  } else if (digits.startsWith('01') || digits.startsWith('8801')) {
    reason = 'invalid_prefix';
    errorEn = 'Invalid Bangladeshi operator prefix. Allowed prefixes are 013, 014, 015, 016, 017, 018, or 019.';
    errorBn = 'অবৈধ অপারেটর প্রিফিক্স। অনুমোদিত প্রিফিক্সগুলো হলো 013, 014, 015, 016, 017, 018, বা 019।';
  } else {
    reason = digits.length < 11 ? 'too_short' : 'invalid_prefix';
  }

  return {
    valid: false,
    reason,
    canonical: null,
    local: null,
    e164: null,
    errorEn,
    errorBn,
    error: `${errorEn} / ${errorBn}`,
  };
}
