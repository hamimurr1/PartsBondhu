import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBangladeshiPhone } from '../src/utils/phoneValidation.js';
import { validateBangladeshiPhone as validateBangladeshiPhoneFrontend } from '../../src/utils/phoneValidation.js';
import { validateRegisterInput } from '../src/validators/auth.validator.js';
import { validateChatInput } from '../src/validators/ai.validator.js';
import { handleAiChat } from '../src/services/ai.service.js';
import {
  buildLocalReasonedReply,
  detectConversationLanguage,
  extractSymptomSignals,
} from '../src/services/mekuReasoner.service.js';
import { pool } from '../src/config/db.js';
import { createApp } from '../src/app.js';

process.env.NODE_ENV = 'test';

test.after(async () => {
  await pool.end().catch(() => {});
});

// =========================================================================
// ISSUE 1 — BANGLADESH REGISTRATION PHONE VALIDATION
// =========================================================================

test('PHONE-01: Accepts valid 11-digit, +880, and 880 Bangladeshi mobile formats and normalizes identically', () => {
  const local = validateBangladeshiPhone('01712345678');
  const plus880 = validateBangladeshiPhone('+8801712345678');
  const plain880 = validateBangladeshiPhone('8801712345678');
  const spaced = validateBangladeshiPhone('+880 1712-345678');

  for (const r of [local, plus880, plain880, spaced]) {
    assert.equal(r.valid, true, `Expected valid for ${JSON.stringify(r)}`);
    assert.equal(r.canonical, '8801712345678');
    assert.equal(r.local, '01712345678');
    assert.equal(r.e164, '+8801712345678');
  }

  // All valid operator prefixes 013-019
  for (const prefix of ['013', '014', '015', '016', '017', '018', '019']) {
    const r = validateBangladeshiPhone(`${prefix}12345678`);
    assert.equal(r.valid, true, `Expected prefix ${prefix} to be valid`);
  }
});

test('PHONE-02: Rejects 12-digit number, invalid prefix, too short, too long, letters, and malformed input', () => {
  const invalidCases = [
    ['017123456789', 'too_long', 'reported 12-digit local number'],
    ['0171234567', 'too_short', '10-digit too short'],
    ['0171234567890', 'too_long', '13-digit starting with 01'],
    ['88017123456789', 'too_long', '14-digit with 880'],
    ['+88017123456789', 'too_long', '14-digit with +880'],
    ['+880171234567', 'too_short', '12-digit with +880'],
    ['01212345678', 'invalid_prefix', 'invalid prefix 012'],
    ['01112345678', 'invalid_prefix', 'invalid prefix 011'],
    ['01012345678', 'invalid_prefix', 'invalid prefix 010'],
    ['02123456789', 'invalid_prefix', 'landline/non-mobile prefix'],
    ['0171234567a', 'invalid_characters', 'alphabetic character'],
    ['abc01712345678', 'invalid_characters', 'prefix letters'],
    ['++8801712345678', 'malformed_plus', 'double plus'],
    ['+01712345678', 'invalid_country_code', 'leading plus on local format'],
    ['+911234567890', 'invalid_country_code', 'non-BD country code'],
    ['1234567', 'too_short', 'old weak 7-digit number'],
  ];

  for (const [input, _reason, label] of invalidCases) {
    const res = validateBangladeshiPhone(input);
    assert.equal(res.valid, false, `Expected INVALID for ${label} (${input})`);
    assert.ok(res.errorEn && res.errorBn, `Expected bilingual error for ${input}`);
  }
});

test('PHONE-03: validateRegisterInput enforces BD phone across ALL 5 public registration roles', () => {
  const roles = ['customer', 'merchant', 'individual_seller', 'garage_owner', 'mechanic'];

  for (const role of roles) {
    // Rejects reported 12-digit number
    assert.throws(
      () =>
        validateRegisterInput({
          name: 'Test User',
          email: `valid_${role}@example.com`,
          password: 'Password123',
          confirmPassword: 'Password123',
          phone: '017123456789',
          role,
        }),
      (err) => err.statusCode === 400 && err.code === 'INVALID_PHONE_NUMBER' && /11 digits|১১ ডিজিট/.test(err.message),
      `Role ${role} must reject 12-digit phone`
    );

    // Accepts and normalizes 01..., +880..., and 880... consistently for duplicate checks
    const a = validateRegisterInput({
      name: 'Test User',
      email: `a_${role}@example.com`,
      password: 'Password123',
      confirmPassword: 'Password123',
      phone: '01812345678',
      role,
    });
    const b = validateRegisterInput({
      name: 'Test User',
      email: `b_${role}@example.com`,
      password: 'Password123',
      confirmPassword: 'Password123',
      phone: '+8801812345678',
      role,
    });
    const c = validateRegisterInput({
      name: 'Test User',
      email: `c_${role}@example.com`,
      password: 'Password123',
      confirmPassword: 'Password123',
      phone: '8801812345678',
      role,
    });

    assert.equal(a.normalizedPhone, '8801812345678');
    assert.equal(b.normalizedPhone, '8801812345678');
    assert.equal(c.normalizedPhone, '8801812345678');
    assert.equal(a.phone, '+8801812345678');
    assert.equal(b.phone, '+8801812345678');
    assert.equal(c.phone, '+8801812345678');
  }
});

test('PHONE-04: Auth HTTP endpoint rejects 12-digit phone before touching DB (duplicate check uses normalized form)', async () => {
  const app = createApp();
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Twelve Digit Check',
        email: 'twelve@example.com',
        phone: '017123456789',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'customer',
      }),
    });
    const json = await res.json();
    assert.equal(res.status, 400);
    assert.equal(json.code, 'INVALID_PHONE_NUMBER');
    assert.match(json.message, /11 digits/);
    assert.match(json.message, /১১ ডিজিট/);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

// =========================================================================
// ISSUE 2, 3 & 4 — MEKU AUTOMOTIVE REASONING, SAFETY & CONVERSATIONS
// =========================================================================

test('MEKU-01: Critical brake failure ("গাড়ির ব্রেক কাজ করছে না") is handled as safety emergency, never part shopping or generic intro', async () => {
  const res = await handleAiChat({
    message: 'আমার গাড়ির ব্রেক কাজ করছে না।',
    language: 'bn',
  });

  assert.equal(res.topicId, 'brake_failure');
  assert.equal(res.severity, 'critical');
  assert.equal(res.recommendedProducts.length, 0, 'Must never treat brake failure as parts purchase');
  assert.doesNotMatch(res.textBn, /আমি diagnosis করি/);
  assert.doesNotMatch(res.textBn, /ব্র্যান্ড, মডেল এবং সাল/);
  assert.match(res.textBn, /safety|নিরাপত্তা/i);
  assert.match(res.textBn, /চালানো বন্ধ|চালাবেন না|থামার চেষ্টা/);
  assert.match(res.textBn, /নিচে|শক্ত/);
  assert.match(res.textBn, /warning light|ওয়ার্নিং লাইট/i);

  // Follow-up turn adapts specifically to pedal sinking to the floor + warning light!
  const followUp = await handleAiChat({
    message: 'পেডাল একদম নিচে চলে যাচ্ছে এবং ব্রেক ওয়ার্নিং লাইট জ্বলছে।',
    inquiryState: res.updatedInquiry,
    language: 'bn',
    conversationHistory: [
      { sender: 'user', text: 'আমার গাড়ির ব্রেক কাজ করছে না।' },
      { sender: 'ai', text: res.textBn },
    ],
  });
  assert.equal(followUp.severity, 'critical');
  assert.match(followUp.textBn, /হাইড্রোলিক|লিক|মাস্টার সিলিন্ডার/);
  assert.match(followUp.textBn, /চালাবেন না/);
  assert.equal(followUp.updatedInquiry.lastIntent, 'troubleshooting_followup');
});

test('MEKU-02: All 10 required troubleshooting scenarios produce targeted, ranked, safety-aware technician replies', async () => {
  const scenarios = [
    { msg: 'Engine starts but immediately stops after 2 seconds', expectedTopic: 'engine_start_then_stall', match: /fuel|throttle|idle/i },
    { msg: 'গাড়ি অতিরিক্ত গরম হয়ে যাচ্ছে', expectedTopic: 'engine_overheating', expectedSeverity: 'critical', match: /রেডিয়েটর ক্যাপ/ },
    { msg: 'Amar battery bar bar down hoye jacche', expectedTopic: 'battery_not_charging', match: /alternator|charging/i },
    { msg: 'ইঞ্জিন থেকে অস্বাভাবিক ঠকঠক শব্দ হচ্ছে', expectedTopic: 'engine_noise', match: /অয়েল|বেল্ট|বিয়ারিং/ },
    { msg: 'Brake pedal feels very soft and sinks low', expectedTopic: 'brake_soft_pedal', expectedSeverity: 'critical', match: /air|leak|hydraulic/i },
    { msg: 'হঠাৎ গাড়ির পাওয়ার কমে গেছে, টানছে না', expectedTopic: 'poor_acceleration', expectedSeverity: 'critical', match: /ফুয়েল|ইগনিশন|limp mode/i },
    { msg: 'গাড়ির AC একদম ঠান্ডা করছে না', expectedTopic: 'ac_not_cooling', match: /গ্যাস|কনডেনসার|ফ্যান/ },
    { msg: 'My car is consuming too much fuel lately', expectedTopic: 'high_fuel_consumption', match: /air filter|tyre|spark plug/i },
    { msg: 'বেশি স্পিডে গাড়ি ও স্টিয়ারিং কাঁপছে', expectedTopic: 'steering_vibration', match: /ব্যালেন্সিং|রিম|অ্যালাইনমেন্ট/ },
    { msg: 'গিয়ার পড়তে সমস্যা হচ্ছে, খুব শক্ত লাগছে', expectedTopic: 'gear_shift_difficulty', match: /ক্লাচ|ট্রান্সমিশন|ATF|CVT/ },
  ];

  for (const s of scenarios) {
    const res = await handleAiChat({ message: s.msg, language: detectConversationLanguage(s.msg) === 'en' ? 'en' : 'bn' });
    assert.equal(res.topicId, s.expectedTopic, `Scenario "${s.msg}" mapped to ${res.topicId} instead of ${s.expectedTopic}`);
    if (s.expectedSeverity) {
      assert.equal(res.severity, s.expectedSeverity, `Scenario "${s.msg}" severity mismatch`);
    }
    const text = detectConversationLanguage(s.msg) === 'en' ? res.textEn : res.textBn;
    assert.match(text, s.match, `Scenario "${s.msg}" reply lacked expected technical reasoning: ${text}`);
    assert.doesNotMatch(text, /আমি diagnosis করি/);
    assert.ok(text.length >= 120, `Scenario "${s.msg}" reply too short/generic`);
  }
});

test('MEKU-03: Multi-symptom reasoning combines symptoms across turns and links shared root causes', () => {
  // Single-turn combined symptoms: overheating + AC not cooling -> cooling fan / airflow
  const s1 = extractSymptomSignals('গাড়ি গরম হয়ে যাচ্ছে আর AC ও ঠান্ডা করছে না');
  assert.ok(s1.merged.includes('engine_overheating'));
  assert.ok(s1.merged.includes('ac_not_cooling'));
  const r1 = buildLocalReasonedReply({
    message: 'গাড়ি গরম হয়ে যাচ্ছে আর AC ও ঠান্ডা করছে না',
    detectedLang: 'bn',
    currentSymptoms: s1.current,
    mergedSymptoms: s1.merged,
  });
  assert.equal(r1.mode, 'multi-symptom');
  assert.equal(r1.severity, 'critical');
  assert.match(r1.textBn, /কুলিং ফ্যান/);
  assert.match(r1.textBn, /রেডিয়েটর ক্যাপ/);

  // Multi-turn accumulation: battery repeated drain (turn 1) + weak headlights (turn 2)
  const turn1 = extractSymptomSignals('Amar battery bar bar dead hoye jacche');
  const turn2 = extractSymptomSignals('Headlight-er alo o kom lagche', turn1.merged);
  const r2 = buildLocalReasonedReply({
    message: 'Headlight-er alo o kom lagche',
    detectedLang: 'banglish',
    currentSymptoms: turn2.current,
    mergedSymptoms: turn2.merged,
  });
  assert.equal(r2.mode, 'multi-symptom');
  assert.match(r2.textBn, /Alternator/i);
  assert.match(r2.textBn, /charging/i);
});

test('MEKU-04: Language detection & Banglish matching + uncertainty honesty (no generic repetition)', async () => {
  assert.equal(detectConversationLanguage('গাড়ির ব্রেক কাজ করছে না'), 'bn');
  assert.equal(detectConversationLanguage('Amar gari start hocche na'), 'banglish');
  assert.equal(detectConversationLanguage('My car AC is blowing warm air'), 'en');

  // Unfamiliar vague message must acknowledge uncertainty honestly and ask clarifying questions
  const vague = await handleAiChat({
    message: 'গাড়িতে কেমন যেন একটা অদ্ভুত ভাব লাগছে',
    language: 'bn',
    conversationHistory: [{ sender: 'user', text: 'হ্যালো' }],
  });
  assert.equal(vague.reasoningMode, 'uncertainty-clarification');
  assert.doesNotMatch(vague.textBn, /আমি diagnosis করি/);
  assert.match(vague.textBn, /লক্ষণ|কখন/);

  // validateChatInput preserves conversationHistory safely
  const parsed = validateChatInput({
    message: 'Test',
    language: 'bn',
    conversationHistory: [
      { sender: 'user', text: 'Turn 1' },
      { sender: 'ai', text: 'Reply 1' },
    ],
  });
  assert.equal(parsed.conversationHistory.length, 2);
});

test('MEKU-05: High-speed vibration + brake vibration multi-turn narrows to warped front brake discs (Bangla, Banglish, EN) without affecting pure vibration or part shopping', async () => {
  // Bangla exact reported conversation
  const bn1 = await handleAiChat({
    message: 'গাড়ি high speed-এ চালালে কাঁপে।',
    language: 'bn',
  });
  assert.equal(bn1.topicId, 'steering_vibration');
  assert.ok(bn1.updatedInquiry.reportedSymptoms.includes('high_speed_vibration'));

  const bn2 = await handleAiChat({
    message: 'ব্রেক ধরলে কাঁপুনি আরও বাড়ে।',
    inquiryState: bn1.updatedInquiry,
    language: 'bn',
    conversationHistory: [
      { sender: 'user', text: 'গাড়ি high speed-এ চালালে কাঁপে।' },
      { sender: 'ai', text: bn1.textBn },
    ],
  });
  assert.equal(bn2.topicId, 'brake_vibration');
  assert.equal(bn2.reasoningMode, 'multi-symptom');
  assert.equal(bn2.updatedInquiry.lastIntent, 'troubleshooting_followup');
  assert.ok(bn2.updatedInquiry.reportedSymptoms.includes('high_speed_vibration'));
  assert.ok(bn2.updatedInquiry.reportedSymptoms.includes('brake_vibration'));
  assert.match(bn2.textBn, /ব্রেক ডিস্ক|রোটার/);
  assert.match(bn2.textBn, /নিশ্চিত বলা সম্ভব নয়/);
  assert.match(bn2.textBn, /ভিজা রাস্তায়|এড়িয়ে চলুন/);

  // Banglish variant
  const bl1 = await handleAiChat({
    message: 'Amar gari high speed e chalale kape',
    language: 'bn',
  });
  assert.equal(bl1.topicId, 'steering_vibration');
  const bl2 = await handleAiChat({
    message: 'Brake dhorle kapon aro bare',
    inquiryState: bl1.updatedInquiry,
    language: 'bn',
  });
  assert.equal(bl2.topicId, 'brake_vibration');
  assert.equal(bl2.reasoningMode, 'multi-symptom');
  assert.equal(bl2.detectedLanguage, 'banglish');
  assert.match(bl2.textBn, /warped front brake disc/i);
  assert.match(bl2.textBn, /100% sure bola jay na/i);

  // English variant
  const en1 = await handleAiChat({
    message: 'My car vibrates at high speed on the highway',
    language: 'en',
  });
  assert.equal(en1.topicId, 'steering_vibration');
  const en2 = await handleAiChat({
    message: 'The vibration gets worse when I press the brake pedal',
    inquiryState: en1.updatedInquiry,
    language: 'en',
  });
  assert.equal(en2.topicId, 'brake_vibration');
  assert.equal(en2.reasoningMode, 'multi-symptom');
  assert.match(en2.textEn, /warped front brake discs/i);
  assert.match(en2.textEn, /cannot confirm/i);
  assert.match(en2.textEn, /wet roads|hard braking/i);

  // Pure brake-pad shopping query remains unaffected
  const shop = await handleAiChat({
    message: 'Amar car er jonno brake pad lagbe.',
    language: 'bn',
  });
  assert.equal(shop.recommendedProducts.length, 0);
  assert.match(shop.textBn, /ব্র্যান্ড|মডেল|সাল/);

  // Unrelated vibration (steering only, no braking) stays steering_vibration
  const solo = await handleAiChat({
    message: 'Steering wheel shakes slightly at 80 km/h',
    language: 'en',
  });
  assert.equal(solo.topicId, 'steering_vibration');
  assert.equal(solo.reasoningMode, 'scenario-reasoned');
});

test('PHONE-05: Strict separator/parenthesis formatting & frontend/backend validator parity on shared fixtures', () => {
  const sharedFixtures = [
    // Valid
    ['01712345678', true, '8801712345678'],
    ['+8801712345678', true, '8801712345678'],
    ['8801712345678', true, '8801712345678'],
    ['+880 1712-345678', true, '8801712345678'],
    ['01712-345678', true, '8801712345678'],
    ['(017)12345678', true, '8801712345678'],
    ['+880 (17) 1234-5678', true, '8801712345678'],
    // Invalid (malformed formatting, lengths, prefixes, letters)
    ['017(12345678', false, null],
    ['017)12345678', false, null],
    ['017()12345678', false, null],
    ['((017))12345678', false, null],
    ['017---12345678', false, null],
    ['017--12345678', false, null],
    ['017  12345678', false, null],
    ['01712345678-', false, null],
    ['+ -8801712345678', false, null],
    ['017123456789', false, null],
    ['+88017123456789', false, null],
    ['01212345678', false, null],
    ['0171234567', false, null],
    ['0171234567a', false, null],
    ['++8801712345678', false, null],
    ['+01712345678', false, null],
    ['', false, null],
  ];

  for (const [input, expectedValid, expectedCanonical] of sharedFixtures) {
    const be = validateBangladeshiPhone(input);
    const fe = validateBangladeshiPhoneFrontend(input);
    assert.equal(be.valid, expectedValid, `Backend validity mismatch for "${input}"`);
    assert.equal(fe.valid, expectedValid, `Frontend validity mismatch for "${input}"`);
    assert.equal(be.canonical, expectedCanonical, `Backend canonical mismatch for "${input}"`);
    assert.equal(fe.canonical, expectedCanonical, `Frontend canonical mismatch for "${input}"`);
    assert.equal(be.local, fe.local, `Parity local mismatch for "${input}"`);
    assert.equal(be.e164, fe.e164, `Parity e164 mismatch for "${input}"`);
    if (!expectedValid) {
      assert.ok(be.errorEn && be.errorBn, `Backend missing bilingual error for "${input}"`);
      assert.ok(fe.errorEn && fe.errorBn, `Frontend missing bilingual error for "${input}"`);
    }
  }
});

test('MEKU-06: Banglish overheating recognition & accurate English detection for "bike" sentences', async () => {
  const overheatVariants = [
    'Gari heat hoye jacche',
    'Amar gari gorom hoye jacche',
    'Garir engine beshi heat dicche',
  ];
  for (const msg of overheatVariants) {
    const sig = extractSymptomSignals(msg);
    assert.ok(sig.current.includes('engine_overheating'), `Expected engine_overheating for "${msg}", got ${JSON.stringify(sig.current)}`);
    const res = await handleAiChat({ message: msg, language: 'bn' });
    assert.equal(res.topicId, 'engine_overheating', `Expected topic engine_overheating for "${msg}"`);
    assert.equal(res.severity, 'critical');
    assert.match(res.textBn, /radiator cap/i);
  }

  // English sentence containing "bike" must be detected as English, NOT Banglish
  assert.equal(detectConversationLanguage('My bike is making noise near the chain'), 'en');
  assert.equal(detectConversationLanguage('My bike engine is overheating'), 'en');
  assert.equal(detectConversationLanguage('Amar bike start hocche na'), 'banglish');
  assert.equal(detectConversationLanguage('Gari heat hoye jacche'), 'banglish');
});
