/**
 * PartsBondhu — Meku Automotive Reasoning & Technician Conversation Engine
 *
 * Design principles:
 *   1. Safety-critical problems ALWAYS take priority over spare-part shopping.
 *   2. Multi-symptom reasoning combines current + prior conversation symptoms
 *      to rank likely root causes and explain WHY they fit.
 *   3. Sounds like a knowledgeable, calm Bangladeshi automotive technician —
 *      concise, natural Bangla / Banglish / English, zero robotic filler or
 *      repeated generic intros ("আমি diagnosis করি").
 *   4. Honest about uncertainty (never claims physical inspection or certainty).
 *   5. Asks at most 1-2 targeted follow-up questions per turn.
 *   6. Optionally delegates reasoning to a server-configured LLM (Gemini / OpenAI)
 *      with live PartsBondhu DB grounding when API credentials exist, cleanly
 *      falling back to this local reasoning engine otherwise.
 */

const TECH_SYSTEM_PROMPT = `You are Meku (মেকু), a calm, practical, senior Bangladeshi automotive technician assisting users on PartsBondhu.
Rules:
- Match the user's language naturally: standard Bangladeshi Bangla if they write Bangla script, natural Banglish if they write Banglish, English if they write English.
- Understand the user's actual vehicle problem immediately. NEVER repeat generic intros like "আমি diagnosis করি" or "I can diagnose problems."
- Prioritize safety-critical faults (brake failure, brake fluid leak, soft pedal sinking to floor, engine overheating/steam, sudden loss of power in traffic, smoke/fire smell). Tell the user to stop safely and NEVER suggest driving an unsafe vehicle or opening a hot radiator cap.
- Distinguish observed symptoms from possible root causes. Rank the 2-3 most likely causes by likelihood and briefly explain WHY each fits.
- Combine multiple symptoms mentioned across the conversation history. Adapt when the user adds new answers.
- Never pretend to have inspected the vehicle physically and never claim 100% certainty from text alone.
- Keep answers concise, warm, plain-language (avoid unexplained jargon). Ask only 1 or 2 sharp follow-up questions at a time.
- Never invent stock, prices, sellers, or unverified part compatibility. Recommend a qualified mechanic/garage when physical inspection or hydraulic/safety repair is needed.`;

export function normalizeAutomotiveText(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/য়/g, 'য়')
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়')
    .replace(/গাড়ি/g, 'গাড়ি')
    .replace(/রেডিয়েটর/g, 'রেডিয়েটর')
    .replace(/গিয়ার/g, 'গিয়ার')
    .replace(/স্টিয়ারিং/g, 'স্টিয়ারিং')
    .replace(/ব্যাটারী/g, 'ব্যাটারি')
    .replace(/ফুয়েল/g, 'ফুয়েল')
    .replace(/অয়েল/g, 'অয়েল')
    .replace(/ধোঁয়া/g, 'ধোঁয়া')
    .replace(/হয়ে/g, 'হয়ে')
    .replace(/যাচ্ছে/g, 'যাচ্ছে')
    .replace(/আওয়াজ/g, 'আওয়াজ')
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectConversationLanguage(message = '', fallbackLang = 'bn') {
  const raw = String(message || '').trim();
  if (/[\u0980-\u09FF]/.test(raw)) return 'bn';

  const banglishMarkers = /\b(amar|amader|gari|garir|hocche|hoye|hoy|korche|kore|korle|dicche|nicche|dhore|dhorche|dhorle|dhorena|kape|kapche|kapon|kaponi|aro|bare|gorom|shobdo|awaj|thanda|tel|beshi|kom|kome|barbar|bar bar|lagbe|chai|dorkar|nosto|bondho|ache|ase|nai|na|jache|jacche|chole|porte|atke|niche|shokto|norom|sudhu|kintu|ar|ebong|er|ta|te|ektu|ekdom|ekhono|sokal|sokale|jam)\b/i;
  if (banglishMarkers.test(raw)) return 'banglish';

  if (/[a-zA-Z]{2,}/.test(raw)) return 'en';
  return fallbackLang === 'en' ? 'en' : 'bn';
}

export function getLlmConfig() {
  const explicit = String(process.env.AI_CHAT_PROVIDER || '').trim().toLowerCase();
  if (explicit === 'local' || explicit === 'none') {
    return { configured: false, provider: 'local-diagnostic-reasoner' };
  }
  if (process.env.GEMINI_API_KEY?.trim() && (!explicit || explicit === 'gemini')) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash',
    };
  }
  if (process.env.OPENAI_API_KEY?.trim() && (!explicit || explicit === 'openai')) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
    };
  }
  return { configured: false, provider: 'local-diagnostic-reasoner' };
}

/**
 * Semantic symptom rules — match concept combinations rather than rigid exact sentences.
 */
const SYMPTOM_DETECTORS = [
  {
    id: 'brake_failure',
    topicId: 'brake_failure',
    severity: 'critical',
    test: (q) =>
      /(ব্রেক ফেল|\bbrake fail|\bbrakes? fail|\bno brakes?\b|\bzero brakes?\b|\blost brakes?\b|\bbrake gone\b)/i.test(q) ||
      (/(ব্রেক|\bbrake\b|\bbrakes\b)/.test(q) &&
        /(কাজ করছে না|কাজ করে না|কাজ করে নাই|ধরছে না|ধরে না|একদম.*না|কাজ বন্ধ|নষ্ট|\bkaj korche na\b|\bkaj kore na\b|\bkaj na\b|\bnot working\b|\bstopped working\b|\bdoesn'?t work\b|\bdoes not work\b|\bdead\b|\bdhore na\b|\bdhorche na\b|\bnot gripping\b|\bwon'?t stop\b|\bwont stop\b|\bno stopping\b|pedal.*floor|নিচে চলে)/.test(q)),
  },
  {
    id: 'brake_fluid_leak',
    topicId: 'brake_fluid_leak',
    severity: 'critical',
    test: (q) =>
      /(ব্রেক|brake)/.test(q) && /(লিক|ফ্লুইড|অয়েল|oil|fluid|leak|পড়ছে|পানি|ভেজা)/.test(q),
  },
  {
    id: 'brake_soft_pedal',
    topicId: 'brake_soft_pedal',
    severity: 'critical',
    test: (q) =>
      /(ব্রেক|brake|পেডাল|প্যাডেল|pedal)/.test(q) &&
      /(নরম|স্পঞ্জি|নিচে|মেঝে|দাবছে|নরম হয়ে|soft|spongy|sink|sinks|floor|goes down|goes low|mushy|norom|niche|pressure kom|পাম্প)/.test(q),
  },
  {
    id: 'brake_vibration',
    topicId: 'brake_vibration',
    severity: 'warning',
    test: (q) =>
      /(ব্রেক|brake)/.test(q) && /(কাঁপ|কাপ|ভাইব্র|vibrat|shudder|shake|puls|kape|kapche|kapon|kaponi|ঝাঁকুনি)/.test(q),
  },
  {
    id: 'brake_noise',
    topicId: 'brake_squeaking',
    severity: 'warning',
    test: (q) =>
      /(ব্রেক|brake)/.test(q) && /(শব্দ|আওয়াজ|কিচকিচ|ঘষা|noise|sound|squeak|grind|screech|shobdo|awaj)/.test(q),
  },
  {
    id: 'brake_long_stopping',
    topicId: 'brake_long_stopping',
    severity: 'critical',
    test: (q) =>
      /(ব্রেক|brake)/.test(q) && /(কম ধর|দেরি|থামতে|weak|longer to stop|kom dhore|stop distance|slow stop|slip)/.test(q),
  },
  {
    id: 'engine_start_then_stall',
    topicId: 'engine_start_then_stall',
    severity: 'warning',
    test: (q) =>
      /(স্টার্ট|চালু|start|starts|crank|idle|ইঞ্জিন|engine)/.test(q) &&
      /(সাথে সাথে.*বন্ধ|হয়ে.*বন্ধ|বন্ধ হয়ে|নিভে যায়|থেমে যায়|মরে যায়|immediately.*stop|stops? immediately|stalls?|dies right|turns off|shuts off|cuts out|keeps dying|bondho hoye|off hoye|theme jay|nive jay|more jay)/.test(q),
  },
  {
    id: 'engine_overheating',
    topicId: 'engine_overheating',
    severity: 'critical',
    test: (q) =>
      /(ওভারহিট|overheat|overheating|boiling|বাষ্প|steam|তাপমাত্রা.*বেশি|temp.*high|টেম্পারেচার.*লাল|red temp)/.test(q) ||
      (/(ইঞ্জিন|গাড়ি|রেডিয়েটর|engine|car|radiator|coolant|মোটর|\bgari\b|\bgarir\b)/.test(q) &&
        /(গরম|হিট|hot|gorom|heat|boil|smoke|ধোঁয়া)/.test(q)),
  },
  {
    id: 'coolant_leak',
    topicId: 'coolant_leak',
    severity: 'critical',
    test: (q) =>
      /(কুল্যান্ট|coolant|রেডিয়েটর|radiator|অ্যান্টিফ্রিজ|antifreeze)/.test(q) &&
      /(লিক|leak|পড়ছে|পানি|কম|low|drip|wet|empty|শেষ)/.test(q),
  },
  {
    id: 'cooling_fan',
    topicId: 'cooling_fan',
    severity: 'warning',
    test: (q) =>
      /(কুলিং ফ্যান|রেডিয়েটর ফ্যান|cooling fan|radiator fan|ফ্যান.*ঘুরছে না|fan.*not spinning|fan ghurche na|fan nosto)/.test(q),
  },
  {
    id: 'battery_repeated_drain',
    topicId: 'battery_not_charging',
    severity: 'warning',
    test: (q) =>
      /(ব্যাটারি|battery|চার্জ|charge)/.test(q) &&
      /(বারবার|বার বার|মরে|ডেড|ডাউন|শেষ|চার্জ থাকে না|চার্জ নিচ্ছে না|ধরে রাখে না|repeated|keeps dying|dying again|drains?|won'?t hold|not charging|bar bar|barbar|down|dead|drain|charge sesh|charge thake na|charge hoy na|charge nicche na|more jacche|daily)/.test(q),
  },
  {
    id: 'battery_dead',
    topicId: 'battery_dead',
    severity: 'warning',
    test: (q) =>
      /(ব্যাটারি|battery)/.test(q) && /(নষ্ট|শেষ|ডেড|dead|flat|down|empty|sesh|nosto)/.test(q),
  },
  {
    id: 'engine_noise',
    topicId: 'engine_noise',
    severity: 'warning',
    test: (q) =>
      /(ইঞ্জিন|engine|মোটর|motor)/.test(q) &&
      /(শব্দ|আওয়াজ|অস্বাভাবিক|ঠকঠক|টকটক|ঘরঘর|কটকট|হিসহিস|knock|tick|rattl|clunk|tap|weird noise|strange noise|abnormal|unusual|noise|sound|shobdo|awaj|thik thik|tok tok|khot khot)/.test(q),
  },
  {
    id: 'sudden_power_loss',
    topicId: 'poor_acceleration',
    severity: 'critical',
    test: (q) =>
      /(হঠাৎ|sudden|power loss|lost power|loss of power|limp mode|টানছে না|টানে না|পিকআপ.*কম|পিকআপ.*নেই|accelerat)/.test(q) ||
      (/(পাওয়ার|শক্তি|পিকআপ|স্পিড|গতি|ইঞ্জিন|power|pickup|speed|throttle|acceleration)/.test(q) &&
        /(হঠাৎ.*কম|কমে যাচ্ছে|কমে গেছে|নেই|নাই|drop|loss|lost|weak|sluggish|cut|bog|hesitat|kome|kom|tanche na|tane na|slow)/.test(q)),
  },
  {
    id: 'ac_not_cooling',
    topicId: 'ac_not_cooling',
    severity: 'info',
    test: (q) =>
      /(এসি|ac\b|a\/c|air condition|aircon)/.test(q) &&
      /(ঠান্ডা|cool|cold|গরম|warm|hot|কাজ করছে না|নষ্ট|কম|thanda|kaj korche na|nosto|not cooling|blowing warm|blowing hot)/.test(q),
  },
  {
    id: 'high_fuel_consumption',
    topicId: 'high_fuel_consumption',
    severity: 'info',
    test: (q) =>
      /(তেল|জ্বালানি|ফুয়েল|পেট্রোল|অকটেন|ডিজেল|মাইলেজ|fuel|petrol|octane|diesel|mileage|mpg|km\/l|tel)/.test(q) &&
      /(বেশি|খরচ|অতিরিক্ত|কম দিচ্ছে|কম|খেয়ে|টানছে|high|excessive|too much|poor|bad|low|dropping|worse|beshi|khoroch|kheye|kom|drinking)/.test(q),
  },
  {
    id: 'high_speed_vibration',
    topicId: 'steering_vibration',
    severity: 'warning',
    test: (q) =>
      (/(স্পিড|গতি|হাইওয়ে|হাই স্পিড|high speed|highway|speed|60|70|80|90|100|120|দ্রুত)/.test(q) &&
        /(কাঁপ|কাপ|ভাইব্র|ঝাঁকুনি|শেক|vibrat|shake|shaking|shudder|wobble|kape|kapche|kapon|kaponi|jhakuni)/.test(q)) ||
      /(স্টিয়ারিং|steering)/.test(q) && /(কাঁপ|কাপ|vibrat|shake|wobble|kape|kapche)/.test(q),
  },
  {
    id: 'gear_shifting_problem',
    topicId: 'gear_shift_difficulty',
    severity: 'warning',
    test: (q) =>
      /(গিয়ার|gear|গিয়ারবক্স|gearbox|ট্রান্সমিশন|transmission)/.test(q) &&
      /(পড়ছে না|পড়ে না|লাগছে না|শক্ত|আটকে|বদলাতে|সমস্যা|জার্ক|ঝাঁকুনি|শব্দ|পিছলা|hard|stuck|difficult|slip|jerk|grind|clunk|shift|shifting|change|changing|not engaging|won'?t shift|porte na|atke|shokto|somossa|problem|late|lagche na)/.test(q),
  },
  {
    id: 'clutch_slipping',
    topicId: 'clutch_slipping',
    severity: 'warning',
    test: (q) => /(ক্লাচ|clutch)/.test(q) && /(স্লিপ|পুড়ে|গন্ধ|slip|burn|smell|high rpm|tight)/.test(q),
  },
  {
    id: 'exhaust_smoke',
    topicId: 'exhaust_smoke',
    severity: 'warning',
    test: (q) => /(ধোঁয়া|smoke|dhoya|dhoa|exhaust smoke|black smoke|white smoke|blue smoke)/.test(q),
  },
  {
    id: 'engine_misfiring',
    topicId: 'engine_misfiring',
    severity: 'warning',
    test: (q) => /(মিসফায়ার|misfir|rough idle|engine.*shak|ইঞ্জিন.*কাঁপ|engine kape|hesitat)/.test(q),
  },
  {
    id: 'vehicle_pulling',
    topicId: 'vehicle_pulling',
    severity: 'warning',
    test: (q) => /(একদিকে টান|pulls? (left|right|to one side)|ekdike tan|alignment|অ্যালাইনমেন্ট)/.test(q),
  },
  {
    id: 'suspension_noise',
    topicId: 'suspension_noise',
    severity: 'warning',
    test: (q) => /(সাসপেনশন|শক|bump|suspension|shock absorber)/.test(q) && /(শব্দ|আওয়াজ|noise|clunk|sound|shobdo|awaj|hard)/.test(q),
  },
  {
    id: 'low_tyre_pressure',
    topicId: 'low_tyre_pressure',
    severity: 'warning',
    test: (q) => /(টায়ার|tyre|tire)/.test(q) && /(হাওয়া কম|পাংচার|ফ্ল্যাট|low|flat|puncture|hawa kom)/.test(q),
  },
  {
    id: 'dashboard_warning_lights',
    topicId: 'dashboard_warning_lights',
    severity: 'warning',
    test: (q) => /(চেক ইঞ্জিন|check engine|warning light|ওয়র্নিং লাইট|abs light|oil light|battery light|লাল লাইট|ড্যাশবোর্ড লাইট|ব্রেক.*লাইট|brake.*light)/.test(q),
  },
  {
    id: 'weak_headlights',
    topicId: 'weak_headlights',
    severity: 'info',
    test: (q) => /(হেডলাইট|headlight|আলো)/.test(q) && /(কম|হালকা|\bdim\b|\bweak\b|flicker|\balo kom\b|\bkom\b)/.test(q),
  },
  {
    id: 'moto_chain_noise',
    topicId: 'moto_chain_noise',
    severity: 'warning',
    test: (q) => /(চেইন|chain|স্প্রকেট|sprocket)/.test(q) && /(শব্দ|আওয়াজ|noise|sound|rattle|loose|dry|shobdo|awaj|ঢিলা|শুকনা)/.test(q),
  },
  {
    id: 'engine_not_starting',
    topicId: 'engine_not_starting',
    severity: 'warning',
    test: (q) =>
      /(স্টার্ট নিচ্ছে না|স্টার্ট হচ্ছে না|স্টার্ট হয় না|চালু হচ্ছে না|start hocche na|start nicche na|start hoy na|won'?t start|wont start|not starting|no start|doesn'?t start|does not start)/.test(q),
  },
];

export function extractSymptomSignals(message = '', previousSymptoms = []) {
  const q = normalizeAutomotiveText(message);
  const current = [];
  for (const det of SYMPTOM_DETECTORS) {
    if (det.test(q)) {
      current.push(det.id);
    }
  }
  const merged = Array.from(new Set([...(Array.isArray(previousSymptoms) ? previousSymptoms : []), ...current]));
  return { current, merged };
}

export function isExplicitPartPurchaseQuery(message = '') {
  const q = normalizeAutomotiveText(message);
  const wantsToBuy = /\b(lagbe|chai|dorkar|price|dam|cost|buy|order|looking for|need a|need an|kinte|kothay pabo)\b/i.test(q)
    || /(লাগবে|দাম|চাই|কিনতে|অর্ডার|কোথায় পাব|দরকার)/.test(q);
  return wantsToBuy;
}

/**
 * Ranks multi-symptom causal hypotheses when more than one symptom is known
 * (either in a single message or accumulated across turns).
 */
function detectMultiSymptomReasoning(symptoms = []) {
  const has = (s) => symptoms.includes(s);

  // Critical brake combination: brake failure / soft pedal + leak or warning light
  if ((has('brake_failure') || has('brake_soft_pedal')) && (has('brake_fluid_leak') || has('dashboard_warning_lights'))) {
    return {
      key: 'hydraulic_brake_failure',
      severity: 'critical',
      topicId: 'brake_failure',
      bn: 'ব্রেক সমস্যা ও ফ্লুইড লিক/ওয়ার্নিং লাইট একসাথে থাকা মানে **হাইড্রোলিক ব্রেক প্রেশার হারানোর প্রবল ঝুঁকি**। এই অবস্থায় গাড়ি একদমই চালাবেন না।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ব্রেক হোস/ক্যালিপারে লিক বা ফ্লুইড শেষ** — প্রেশার না থাকলে পেডাল নিচে চলে যায়।\n2. **মাস্টার সিলিন্ডার ফেইলিউর** — ভেতরে সিল ক্ষয় হলে ব্রেক কাজ করে না।\n\nনিরাপদে থেমে টো সার্ভিস বা দক্ষ মেকানিক ডাকুন। পেডাল কি একদম মেঝেতে লেগে যাচ্ছে?',
      banglish: 'Brake problem er sathe fluid leak ba warning light thaka mane **hydraulic brake pressure loss-er high risk**. Ei obosthay gari ekdom chalaben na.\n\n**Possible root cause (likelihood onujayi):**\n1. **Brake hose/caliper leak ba fluid shesh** — pressure na thakle pedal niche chole jay.\n2. **Master cylinder failure** — bhetorer seal nosto hole brake kaj kore na.\n\nSafe jaygay theme tow/mechanic dakun. Pedal ki ekdom floor-e lege jacche?',
      en: 'Brake failure combined with a leak or warning light strongly signals **hydraulic brake pressure loss** — a critical emergency. Do **NOT** drive this vehicle.\n\n**Ranked likely root causes:**\n1. **Brake fluid leak (hose, line, or caliper seal)** — loss of fluid prevents pressure from reaching the wheels.\n2. **Master cylinder failure** — worn internal seals let pressure bypass instead of clamping the brakes.\n\nHave the car towed to a verified brake specialist. Does the pedal sink all the way to the floor?',
      questionsBn: ['পেডাল কি একদম মেঝেতে চলে যাচ্ছে?', 'চাকার নিচে বা ইঞ্জিনের পাশে কোনো তেলতেলে লিক দেখা যাচ্ছে?'],
      questionsEn: ['Does the pedal sink completely to the floor?', 'Do you see oily fluid near any wheel or under the engine bay?'],
      parts: ['brake pad', 'brake caliper'],
      serviceCategory: 'svc-brake-clutch',
    };
  }

  // Overheating + AC not cooling -> shared cooling fan / condenser / radiator airflow
  if (has('engine_overheating') && has('ac_not_cooling')) {
    return {
      key: 'overheat_plus_ac',
      severity: 'critical',
      topicId: 'engine_overheating',
      bn: 'ইঞ্জিন গরম হওয়া আর AC ঠান্ডা না হওয়া একসাথে দেখা দিলে **কুলিং ফ্যান বা রেডিয়েটর-কনডেনসার এয়ারফ্লো সমস্যা** সবচেয়ে বেশি সম্ভাব্য — কারণ দুটোই সামনের ফ্যানের ওপর নির্ভর করে।\n\n**এখনই নিরাপদ পদক্ষেপ:** গাড়ি নিরাপদ জায়গায় থামিয়ে ইঞ্জিন বন্ধ রাখুন ও ঠান্ডা হতে দিন। **গরম রেডিয়েটর ক্যাপ কখনো খুলবেন না।**\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **কুলিং ফ্যান / ফ্যান রিলে / ফিউজ নষ্ট** — বাতাস না টানলে জ্যামে AC গরম হয় ও ইঞ্জিন ওভারহিট হয়।\n2. **রেডিয়েটর/কনডেনসার ময়লা বা কুল্যান্ট কম** — তাপ বের হতে পারে না।\n\nএসি বন্ধ রাখলে ও রাস্তায় চলন্ত অবস্থায় কি তাপমাত্রা একটু কমে যায়?',
      banglish: 'Engine gorom howa ar AC thanda na howa eksathe hole **cooling fan ba radiator-condenser airflow problem** shobcheye beshi sombhob — karon duto-i shamner fan-er upor depend kore.\n\n**Safety step:** Gari safe jaygay thamiye engine off korun ar thanda hote din. **Gorom radiator cap kokhono khulben na.**\n\n**Ranked likely causes:**\n1. **Cooling fan / relay / fuse nosto** — traffic-e AC gorom hoy ar engine overheat hoy.\n2. **Radiator/condenser block ba coolant kom** — heat ber hote pare na.\n\nAC off rakhle ba gari chola obosthay ki temperature ektu kome?',
      en: 'Overheating **together with** AC not cooling points strongly to a **shared airflow/cooling fault** — both the radiator and AC condenser rely on the front cooling fan.\n\n**Safety first:** Pull over safely, turn off the engine, and let it cool. **NEVER open a hot radiator cap.**\n\n**Ranked likely root causes:**\n1. **Cooling fan motor, relay, or fuse failure** — stops heat rejection in traffic, hurting both AC and engine temperature.\n2. **Blocked radiator/condenser fins or low coolant** — reduces cooling capacity under AC load.\n\nDoes the temperature drop when you turn AC off or keep moving at steady speed?',
      questionsBn: ['AC বন্ধ রাখলে কি তাপমাত্রা কিছুটা কমে?', 'জ্যামে দাঁড়ালে নাকি চলন্ত অবস্থাতেও গরম হয়?'],
      questionsEn: ['Does the temperature drop when you switch AC off?', 'Does it overheat mainly in traffic or while moving freely too?'],
      parts: ['radiator', 'cooling fan'],
      serviceCategory: 'svc-cooling',
    };
  }

  // Repeated battery dying + dim lights or no-start -> charging system / alternator / parasitic drain
  if (has('battery_repeated_drain') && (has('weak_headlights') || has('engine_not_starting') || has('dashboard_warning_lights'))) {
    return {
      key: 'charging_system_drain',
      severity: 'warning',
      topicId: 'battery_not_charging',
      bn: 'ব্যাটারি বারবার ডাউন হওয়ার সাথে লাইট দুর্বল বা স্টার্ট সমস্যা মানে **শুধু ব্যাটারি বদলালেই সমস্যা নাও মিটতে পারে** — চার্জিং সিস্টেমের ত্রুটি হওয়ার সম্ভাবনা বেশি।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **অল্টারনেটর চার্জ দিচ্ছে না / বেল্ট ঢিলা** — চলন্ত গাড়িতে ব্যাটারি রিচার্জ হয় না।\n2. **ব্যাটারি টার্মিনাল ঢিলা/মরিচা** — কারেন্ট ঠিকমতো পৌঁছায় না।\n3. **প্যারাসাইটিক ড্রেইন** — গাড়ি বন্ধ থাকলেও কোনো লাইট/অ্যাকসেসরি চার্জ টানছে।\n\nসঠিক নিশ্চিত হতে অটো-ইলেকট্রিশিয়ান দিয়ে চার্জিং ভোল্টেজ (ইঞ্জিন চালু অবস্থায় ~13.8–14.4V) মাপিয়ে নিন। নতুন ব্যাটারি লাগানোর কতদিন পর আবার ডাউন হচ্ছে?',
      banglish: 'Battery bar bar down howar sathe light dim ba start problem mane **shudhu battery bodlale somossa na-o mit-te pare** — charging system fault howar chance beshi.\n\n**Ranked likely causes:**\n1. **Alternator charge dicche na / belt dhila** — gari chola obosthay battery recharge hoy na.\n2. **Battery terminal loose/corrosion** — current properly jay na.\n3. **Parasitic drain** — gari off thakleo kono light/device charge tanche.\n\nAuto-electrician diye engine chalu obosthay charging voltage (~13.8–14.4V) check koran. Battery charge korar ba notun laganor kotodin por abar down hocche?',
      en: 'Repeated dead batteries **alongside** dim lights or starting trouble suggest a **charging-system problem — replacing the battery alone may not fix it**.\n\n**Ranked likely root causes:**\n1. **Weak alternator or slipping belt** — fails to recharge the battery while driving.\n2. **Corroded or loose battery terminals** — causes voltage drop during charging and cranking.\n3. **Parasitic drain** — a relay, tracker, or cabin light slowly drains power overnight.\n\nHave an auto-electrician test charging voltage (typically ~13.8–14.4V running) before buying another battery. Does it die overnight while parked, or while driving?',
      questionsBn: ['গাড়ি পার্ক করে রাখলে রাতারাতি ডাউন হয়, নাকি চালাতে চালাতেও হয়?', 'ড্যাশবোর্ডে লাল ব্যাটারি লাইট কি জ্বলে?'],
      questionsEn: ['Does it die overnight while parked, or while you are actually driving?', 'Does the red battery warning light stay on while running?'],
      parts: ['alternator', 'battery'],
      serviceCategory: 'svc-ac-electrical',
    };
  }

  // Power loss + stalling / misfire / smoke -> fuel/air/ignition delivery
  if (has('sudden_power_loss') && (has('engine_start_then_stall') || has('engine_misfiring') || has('exhaust_smoke'))) {
    return {
      key: 'fuel_ignition_power_loss',
      severity: 'critical',
      topicId: 'poor_acceleration',
      bn: 'হঠাৎ পাওয়ার কমে যাওয়ার সাথে স্টলিং/মিসফায়ার বা ধোঁয়া মানে **ফুয়েল-এয়ার বা ইগনিশন সিস্টেমে বড় ব্যাঘাত** ঘটেছে।\n\n**নিরাপত্তা:** ওভারটেকিং বা দ্রুত লেনে থাকবেন না — নিরাপদে রাস্তার পাশে সরে আসুন।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ফুয়েল পাম্প বা ফিল্টার জ্যাম** — লোড বাড়লে পর্যাপ্ত তেল ইঞ্জিনে পৌঁছায় না।\n2. **ইগনিশন কয়েল / স্পার্ক প্লাগ ত্রুটি** — এক বা একাধিক সিলিন্ডারে ফায়ার মিস করে।\n3. **এয়ারফ্লো (MAF) / O2 সেন্সর বা ক্যাটালিটিক ব্লক** — জ্বালানি মিশ্রণ ভুল হয়।\n\nকোনো চেক ইঞ্জিন লাইট জ্বলছে কি, এবং এক্সহস্ট থেকে কোনো রঙের ধোঁয়া বের হচ্ছে?',
      banglish: 'Hotat power kome jawar sathe stall/misfire ba dhoya mane **fuel-air ba ignition system-e boro issue**.\n\n**Safety:** Fast lane-e ba overtaking-e jaben na — safe jaygay side korun.\n\n**Ranked likely causes:**\n1. **Fuel pump ba filter jam** — load dile engine-e enough fuel jay na.\n2. **Ignition coil / spark plug fault** — cylinder misfire kore.\n3. **MAF / O2 sensor ba exhaust block** — mixture thik thake na.\n\nCheck engine light ki jolche, ar exhaust diye kono ronger dhoya ber hocche?',
      en: 'Sudden power loss combined with stalling, misfiring, or smoke points to a **fuel, air, or ignition delivery fault**. Avoid overtaking and move safely to the side of the road.\n\n**Ranked likely root causes:**\n1. **Weak fuel pump or clogged fuel filter** — starves the engine under throttle load.\n2. **Faulty ignition coil or spark plugs** — causes misfires and heavy loss of pull.\n3. **Air/fuel sensor (MAF/O2) or restricted exhaust** — upsets combustion balance.\n\nIs the check-engine light flashing or on, and what color is any exhaust smoke?',
      questionsBn: ['চেক ইঞ্জিন লাইট কি জ্বলছে বা ব্লিঙ্ক করছে?', 'কোনো রঙের ধোঁয়া (কালো/সাদা/নীল) বের হচ্ছে?'],
      questionsEn: ['Is the check-engine light solid or flashing?', 'Do you see black, white, or blue smoke from the exhaust?'],
      parts: ['fuel filter', 'ignition coil', 'spark plug'],
      serviceCategory: 'svc-engine-diag',
    };
  }

  // High fuel consumption + poor acceleration or smoke -> combustion efficiency
  if (has('high_fuel_consumption') && (has('sudden_power_loss') || has('exhaust_smoke') || has('engine_misfiring'))) {
    return {
      key: 'rich_mixture_efficiency',
      severity: 'warning',
      topicId: 'high_fuel_consumption',
      bn: 'বেশি তেল খরচ আর কম পিকআপ/ধোঁয়া একসাথে মানে **ইঞ্জিনে জ্বালানি ঠিকমতো পুড়ছে না (rich mixture বা airflow বাধা)**।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **এয়ার ফিল্টার জ্যাম বা থ্রটল বডি ময়লা** — বাতাস কম গেলে তেল বেশি খরচ হয় ও পিকআপ কমে।\n2. **স্পার্ক প্লাগ ক্ষয় বা অক্সিজেন (O2) সেন্সর সমস্যা** — কম্পিউটার ভুল পরিমাণে তেল পাঠায়।\n3. **ফুয়েল ইনজেক্টর লিক বা মিসফায়ার**।\n\nসর্বশেষ কবে এয়ার ফিল্টার ও স্পার্ক প্লাগ সার্ভিস করিয়েছিলেন?',
      banglish: 'Beshi tel khoroch ar kom pickup/dhoya eksathe mane **engine-e fuel thikmoto purche na (rich mixture ba air block)**.\n\n**Ranked likely causes:**\n1. **Air filter jam / throttle body moyla** — hawa kom gele tel beshi lage ar pickup kome.\n2. **Spark plug khoy / O2 sensor fault** — ECU vul porimane fuel pathay.\n3. **Injector leak / misfire**.\n\nLast kobe air filter ar spark plug service koriyecilen?',
      en: 'High fuel consumption **plus** sluggish pickup or smoke points to **incomplete combustion** (too much fuel or restricted air).\n\n**Ranked likely root causes:**\n1. **Clogged air filter or dirty throttle body** — restricts airflow and kills mileage.\n2. **Worn spark plugs or faulty O2 sensor** — causes the engine to run rich.\n3. **Leaking injector or misfire**.\n\nWhen were the air filter and spark plugs last serviced?',
      questionsBn: ['সর্বশেষ কবে এয়ার ফিল্টার ও স্পার্ক প্লাগ পরিবর্তন করেছেন?', 'কালো ধোঁয়া বা পোড়া তেলের গন্ধ পান কি?'],
      questionsEn: ['When were the air filter and spark plugs last replaced?', 'Do you notice black smoke or a strong unburnt fuel smell?'],
      parts: ['air filter', 'spark plug'],
      serviceCategory: 'svc-engine-diag',
    };
  }

  // High-speed vibration + brake vibration -> warped front brake discs (rotors)
  if (has('high_speed_vibration') && has('brake_vibration')) {
    return {
      key: 'high_speed_plus_brake_vibration',
      severity: 'warning',
      topicId: 'brake_vibration',
      bn: 'বেশি গতিতে কাঁপুনির সাথে **ব্রেক ধরলে কাঁপুনি আরও বাড়া** সাধারণ হুইল ব্যালেন্সিংয়ের চেয়ে **সামনের ব্রেক ডিস্ক (রোটার) বেঁকে যাওয়া বা অসম ক্ষয়ের** সম্ভাবনাই বেশি নির্দেশ করে।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **সামনের ব্রেক ডিস্ক বেঁকে যাওয়া (warped front brake discs)** — ব্রেক প্যাড অসম ডিস্কে ঘষা লাগলে পেডাল ও স্টিয়ারিং দুটোই কেঁপে ওঠে।\n2. **অসম ব্রেক প্যাড জমা / ক্যালিপার পিন জ্যাম** — ব্রেকিংয়ের সময় চাপ সমানভাবে পড়ে না।\n3. **সাসপেনশন বুশ, টাই-রড বা হুইল ব্যালেন্সিং সমস্যা** — উচ্চ গতিতে কাঁপুনি বাড়িয়ে দিতে পারে।\n\nসরাসরি মাপা ছাড়া নিশ্চিত বলা সম্ভব নয় — **দ্রুত গতি ও হঠাৎ হার্ড ব্রেকিং (বিশেষ করে ভিজা রাস্তায়) এড়িয়ে চলুন** এবং দক্ষ মেকানিক দিয়ে ডিস্কের রানাউট ও পুরুত্ব পরীক্ষা করান। কাঁপুনিটা কি স্টিয়ারিংয়ে বেশি অনুভব করেন, নাকি ব্রেক পেডালে?',
      banglish: 'High speed-e kaponir sathe **brake dhorle kapon aro bara** shudhu wheel balancing na — **shamner brake disc (rotor) beke jawa (warped)** howar chance-i beshi.\n\n**Possible causes (likelihood onujayi):**\n1. **Warped front brake discs (rotors)** — brake pad osoman disc-e ghosa lagle steering o pedal duitoi kape.\n2. **Uneven brake pad deposits / seized caliper pin** — braking pressure equal hoy na.\n3. **Suspension bush, tie-rod ba wheel balancing issue** — high speed-e vibration baray.\n\nPhysically disc runout check chara 100% sure bola jay na — **high speed o sudden hard braking (especially veja rastay) eriye cholun** ebong mechanic diye rotor o pad check koran. Kapon-ta ki steering-e beshi lage, naki brake pedal-e?',
      en: 'High-speed shaking that **gets worse specifically when braking** points more strongly to **warped front brake discs (rotors)** than wheel balancing alone.\n\n**Ranked likely root causes:**\n1. **Warped front brake discs (uneven rotor thickness)** — causes pulsing and shudder when pads clamp onto the disc.\n2. **Uneven pad deposits or a sticking caliper pin** — creates irregular braking drag.\n3. **Worn suspension bushings, tie-rods, or out-of-balance wheels** — can amplify shaking at speed.\n\nI cannot confirm the exact cause without a physical inspection — **keep speeds conservative, avoid sudden hard braking (especially on wet roads), and have a mechanic measure rotor runout and thickness.** Do you feel the shudder mostly in the steering wheel or through the brake pedal?',
      questionsBn: ['কাঁপুনিটা কি স্টিয়ারিংয়ে বেশি, নাকি ব্রেক পেডালে?', 'কোনো একপাশে গাড়ি টানে কি?'],
      questionsEn: ['Do you feel the shudder mostly in the steering wheel or in the brake pedal?', 'Does the car pull to one side when braking?'],
      parts: ['brake disc', 'brake pad'],
      serviceCategory: 'svc-brake-clutch',
    };
  }

  return null;
}

/**
 * Natural, concise Bangladeshi technician playbooks per primary symptom.
 * Unlike a rigid 8-bullet wall of text, each reply leads with safety + real insight,
 * ranks 2-3 causes with WHY, acknowledges uncertainty, and asks at most 1-2 questions.
 */
const NATURAL_SCENARIO_GUIDES = {
  brake_failure: {
    severity: 'critical',
    bn: 'এটা খুবই গুরুত্বপূর্ণ **safety issue**। গাড়ি চালানো বন্ধ রাখুন। গাড়ি চলন্ত অবস্থায় থাকলে accelerator ছেড়ে নিরাপদভাবে ধীরে থামার চেষ্টা করুন (প্রয়োজনে engine braking ও সাবধানে হ্যান্ডব্রেক ব্যবহার করে) এবং নিরাপদ জায়গায় গাড়ি সরান — **কখনোই এই অবস্থায় গাড়ি চালিয়ে যাবেন না।**\n\n**কেন এমন হতে পারে (সম্ভাব্যতার ক্রম):**\n1. **ব্রেক ফ্লুইড শেষ বা হাইড্রোলিক লিক** — চাপ তৈরি না হলে পেডাল কাজ করে না।\n2. **মাস্টার সিলিন্ডার নষ্ট** — ভেতরের সিল ফেল করলে হঠাৎ ব্রেক ক্ষমতা হারিয়ে যায়।\n3. **ব্রেক প্যাড পুরোপুরি শেষ বা বুস্টার/ভ্যাকুয়াম সমস্যা** — পেডাল শক্ত লাগলে সাধারণত বুস্টার সমস্যা হতে পারে।\n\nএখানে সরাসরি পরীক্ষা ছাড়া নিশ্চিত বলা সম্ভব নয় — **নিরাপদে টো করে বা দক্ষ মেকানিক ডেকে চেক করান।** ব্রেক পেডেল কি একেবারে নিচে চলে যাচ্ছে, নাকি চাপ দিলে শক্ত লাগছে? কোনো brake warning light জ্বলছে?',
    banglish: 'Eta khub-i critical **safety issue**. Gari chalano bondho rakhun. Gari chola obosthay thakle accelerator chere dhire safe jaygay thamanor chesta korun — **kokhono-i ei obosthay gari chaliye jaben na.**\n\n**Keno emon hote pare (likelihood onujayi):**\n1. **Brake fluid shesh ba hydraulic leak** — pressure na thakle brake kaj kore na.\n2. **Master cylinder fault** — bhetorer seal fail korle sudden brake loss hoy.\n3. **Brake pad shesh ba booster problem** — pedal shokto lagle booster/vacuum issue hote pare.\n\nPhysically check chara sure bola sombhob na — **tow kore ba skilled mechanic deke check koran.** Brake pedal ki ekdom niche chole jacche, naki chap dile shokto lagche? Kono brake warning light jolche?',
    en: 'This is a **critical safety emergency** — do **NOT** continue driving. If the vehicle is moving, release the accelerator immediately, slow down gently using lower gear/engine braking (and cautiously apply the parking brake only if needed), pull completely off the road, and turn hazards on.\n\n**Most likely causes (ranked):**\n1. **Hydraulic brake fluid loss / leak** — without fluid pressure the brakes cannot clamp.\n2. **Failed brake master cylinder** — worn internal seals cause sudden loss of pedal force.\n3. **Brake booster / vacuum failure (if pedal feels rock-hard)** or severely worn pads/caliper fault.\n\nI cannot confirm the exact cause without a physical inspection — **arrange towing or a certified mobile brake mechanic.** Does the brake pedal sink straight to the floor, or feel rock-hard? Is the brake warning light on?',
    questionsBn: ['ব্রেক পেডেল কি একেবারে নিচে চলে যাচ্ছে, নাকি চাপ দিলে শক্ত লাগছে?', 'ড্যাশবোর্ডে কোনো brake warning light জ্বলছে?'],
    questionsEn: ['Does the brake pedal sink to the floor, or feel rock-hard?', 'Is the brake warning light illuminated?'],
    parts: ['brake pad', 'brake caliper'],
    serviceCategory: 'svc-brake-clutch',
  },
  brake_soft_pedal: {
    severity: 'critical',
    bn: 'নরম বা নিচে নেমে যাওয়া ব্রেক পেডাল **জরুরি নিরাপত্তা ঝুঁকি** — জ্যামে বা দ্রুত গতিতে এই গাড়ি চালাবেন না।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ব্রেক লাইনে বাতাস বা ফ্লুইড কমে যাওয়া/লিক** — বাতাস চাপে সংকুচিত হয়, তাই পেডাল স্পঞ্জি লাগে ও থামতে দেরি হয়।\n2. **মাস্টার সিলিন্ডার দুর্বল** — চাপ ধরে রাখতে পারে না।\n3. **পুরোনো বা আর্দ্রতা জমা ব্রেক ফ্লুইড**।\n\nসম্ভব হলে গাড়ি থামিয়ে রাখুন এবং দক্ষ মেকানিক দিয়ে ব্রেক লাইন ও লিক পরীক্ষা করান। পেডাল কয়েকবার পাম্প করলে কি কিছুটা শক্ত হয়, নাকি মেঝে পর্যন্ত নেমে যায়?',
    banglish: 'Norom ba niche neme jawa brake pedal **critical safety risk** — traffic ba highway-te ei gari chalaben na.\n\n**Possible root cause (likelihood onujayi):**\n1. **Brake line-e batash ba fluid leak/kom** — batash compress hoy bole pedal spongy lage.\n2. **Weak master cylinder** — pressure dhore rakhte pare na.\n3. **Old brake fluid**.\n\nSafe jaygay gari thamiye skilled mechanic diye leak o bleeding check koran. Pedal koyekbar pump korle ki ektu shokto hoy, naki niche chole jay?',
    en: 'A soft or spongy brake pedal is a **serious safety risk** — avoid driving in traffic or at highway speeds.\n\n**Most likely causes (ranked):**\n1. **Air in brake lines or low fluid from a leak** — trapped air compresses instead of transferring pressure.\n2. **Failing master cylinder** — allows hydraulic pressure to bleed off internally.\n3. **Old, moisture-contaminated brake fluid**.\n\nArrange towing or a brake inspection before driving further. If you gently pump the pedal while parked, does it temporarily firm up, or sink straight down?',
    questionsBn: ['পেডাল কয়েকবার চাপলে কি কিছুটা শক্ত হয়?', 'ব্রেক ওয়র্নিং লাইট কি জ্বলছে?'],
    questionsEn: ['Does pumping the pedal temporarily firm it up?', 'Is the brake warning light on?'],
    parts: ['brake pad', 'brake caliper'],
    serviceCategory: 'svc-brake-clutch',
  },
  engine_start_then_stall: {
    severity: 'warning',
    bn: 'ইঞ্জিন স্টার্ট নিয়ে সাথে সাথে বন্ধ হয়ে যাওয়া মানে প্রাথমিক স্টার্টের শক্তি (ব্যাটারি/সেল্ফ) ঠিক আছে, কিন্তু **ইঞ্জিন চালু রাখার মতো ফুয়েল, বাতাস বা ইগনিশন স্থির থাকছে না।**\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ফুয়েল প্রেশার কম / ফুয়েল পাম্প বা ফিল্টার জ্যাম** — স্টার্টের সময় একটু তেল পেয়ে চালু হয়, তারপর লোড না টেনে বন্ধ হয়ে যায়।\n2. **থ্রটল বডি / আইডল এয়ার কন্ট্রোল (IAC) ময়লা বা ভ্যাকুয়াম লিক** — আইডল স্পিড ধরে রাখতে পারে না।\n3. **MAF/ক্র্যাংক সেন্সর বা ইমোবিলাইজার কী-ফব সমস্যা**।\n\nনিরাপদ পরীক্ষা: অ্যাক্সিলারেটরে সামান্য চাপ ধরে রাখলে কি গাড়ি চালু থাকে, নাকি তখনও বন্ধ হয়ে যায়? আর এর আগে কি কোনো চেক ইঞ্জিন লাইট জ্বলেছিল?',
    banglish: 'Engine start hoye shathe shathe bondho howa mane battery/self thik ache, kintu **engine chalate je fuel, air ba spark dorkar seta stable thakche na.**\n\n**Possible causes (likelihood onujayi):**\n1. **Weak fuel pump / clogged fuel filter** — start-e ektu fuel pay, tarpor fuel kome bondho hoy.\n2. **Dirty throttle body / IAC valve ba vacuum leak** — idle hold korte pare na.\n3. **MAF/crank sensor ba immobilizer key issue**.\n\nHalka accelerator dhore rakhle ki engine chalu thake, naki tokhono bondho hoye jay? Kono check engine light jolche?',
    en: 'When an engine starts and immediately stalls, your battery and starter are doing their job — the problem is usually **keeping stable fuel, airflow, or spark once running**.\n\n**Most likely causes (ranked):**\n1. **Weak fuel delivery (pump/filter)** — enough pressure to fire briefly, then starves.\n2. **Dirty throttle body / idle air valve or vacuum leak** — engine cannot hold idle RPM.\n3. **Sensor fault (MAF/crank) or immobilizer/key-fob cut**.\n\nIf you lightly hold the accelerator pedal (when parked safely in P/N), does it stay running or still die right away? Is the check-engine light on?',
    questionsBn: ['হালকা অ্যাক্সিলারেটর ধরে রাখলে কি চালু থাকে?', 'এটা কি ঠান্ডা ইঞ্জিনে বেশি হয় নাকি গরম অবস্থাতেও?'],
    questionsEn: ['Does lightly holding the throttle keep it running?', 'Does it happen mostly cold, or even when warmed up?'],
    parts: ['fuel filter', 'spark plug', 'air filter'],
    serviceCategory: 'svc-engine-diag',
  },
  engine_overheating: {
    severity: 'critical',
    bn: 'ইঞ্জিন গরম হয়ে যাওয়া **জরুরি সতর্কতা** — চালিয়ে গেলে হেড গ্যাসকেট বা ইঞ্জিনের বড় ক্ষতি হতে পারে।\n\n**এখনই নিরাপদ পদক্ষেপ:** নিরাপদ জায়গায় গাড়ি থামিয়ে ইঞ্জিন বন্ধ রাখুন এবং **অন্তত ৩০–৪৫ মিনিট ঠান্ডা হতে দিন। গরম অবস্থায় কখনো রেডিয়েটর ক্যাপ খুলবেন না** (ফুটন্ত বাষ্পে গুরুতর পোড়া লাগতে পারে)।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **কুল্যান্ট কমে যাওয়া বা লিক** (রেডিয়েটর/হোস/ওয়াটার পাম্প)।\n2. **কুলিং ফ্যান, রিলে বা ফিউজ নষ্ট** — বিশেষ করে জ্যামে দাঁড়ালে দ্রুত গরম হয়।\n3. **থার্মোস্ট্যাট আটকে থাকা বা রেডিয়েটর জ্যাম**।\n\nসমস্যাটি কি জ্যামে দাঁড়ালে বেশি হয়, নাকি হাইওয়েতে চলন্ত অবস্থায়ও হয়? বনেট থেকে কোনো বাষ্প বা নিচে পানি পড়তে দেখছেন?',
    banglish: 'Engine gorom hoye jawa **critical safety warning** — chaliye gele head gasket ba engine boro damage hote pare.\n\n**Safe step:** Safe jaygay gari thamiye engine off korun, **30–45 min thanda hote din.** **Gorom radiator cap kokhono khulben na** — severe burn hote pare.\n\n**Possible causes (likelihood onujayi):**\n1. **Coolant kom ba leak** (radiator/hose/water pump).\n2. **Cooling fan / relay / fuse nosto** — traffic-e beshi gorom hoy.\n3. **Thermostat stuck ba radiator clog**.\n\nProblem-ta ki jam-e darale beshi hoy, naki highway-te cholte cholte-o hoy? Kono steam ba niche pani porche?',
    en: 'Engine overheating is a **critical warning** — continuing to drive can warp the cylinder head or blow the head gasket.\n\n**Immediate safe action:** Pull over safely, switch the engine OFF, and **wait at least 30–45 minutes for it to cool. NEVER open a hot radiator cap** (pressurized steam causes severe burns).\n\n**Most likely causes (ranked):**\n1. **Low coolant or active leak** (hose, radiator, or water pump).\n2. **Cooling fan, relay, or fuse failure** — especially if it overheats in traffic.\n3. **Stuck thermostat or clogged radiator**.\n\nDoes it overheat mostly in stop-and-go traffic or also while moving steadily? Do you see steam or coolant dripping underneath?',
    questionsBn: ['এটা কি জ্যামে দাঁড়ালে বেশি হয় নাকি চলন্ত অবস্থাতেও?', 'কোনো বাষ্প বা নিচে কুল্যান্ট লিক দেখা যাচ্ছে?'],
    questionsEn: ['Does it overheat mainly in traffic or at highway speed too?', 'Is there visible steam or liquid dripping under the car?'],
    parts: ['radiator', 'cooling fan'],
    serviceCategory: 'svc-cooling',
  },
  battery_repeated_drain: {
    severity: 'warning',
    bn: 'ব্যাটারি বারবার ডাউন হওয়া মানে **সমস্যাটা শুধু ব্যাটারির নাও হতে পারে** — চার্জ ধরে না রাখা বা গাড়ি ঠিকমতো চার্জ না দেওয়ার লক্ষণ।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **অল্টারনেটর ঠিকমতো চার্জ দিচ্ছে না / বেল্ট ঢিলা** — চালানোর সময় ব্যাটারি ভরছে না।\n2. **প্যারাসাইটিক ড্রেইন** — গাড়ি বন্ধ থাকলেও কোনো লাইট, ট্র্যাকার বা শর্ট সার্কিট চার্জ খেয়ে ফেলছে।\n3. **ব্যাটারির সেল দুর্বল/পুরোনো** বা টার্মিনালে মরিচা/ঢিলা সংযোগ।\n\nনতুন ব্যাটারি কেনার আগে অটো-ইলেকট্রিশিয়ান দিয়ে ব্যাটারি লোড টেস্ট ও চার্জিং ভোল্টেজ চেক করানো সবচেয়ে বুদ্ধিমানের কাজ। ব্যাটারিটা কি পার্ক করে রাখলে রাতারাতি মরে যায়, নাকি চালাতে চালাতেও হঠাৎ ডাউন হয়?',
    banglish: 'Battery bar bar down howa mane **problem-ta shudhu battery-r na-o hote pare** — charging ba current drain issue hote pare.\n\n**Possible causes (likelihood onujayi):**\n1. **Alternator charge dicche na / belt dhila**.\n2. **Parasitic drain** — gari bondho thakleo kono light/tracker charge kheye felche.\n3. **Weak old battery cell** ba loose/corroded terminal.\n\nNotun battery kenar age auto-electrician diye charging voltage check koran. Battery ki overnight parked thakle dead hoy, naki chalate chalate-o down hoy?',
    en: 'A battery that keeps dying usually means **either it is not being recharged properly, something is draining it, or the battery cells are worn out** — replacing it blindly can waste money.\n\n**Most likely causes (ranked):**\n1. **Weak alternator or loose belt** — fails to recharge while driving.\n2. **Parasitic electrical drain** — an aftermarket device, stuck relay, or cabin light slowly drains power.\n3. **Aged battery or loose/corroded terminals**.\n\nHave an auto-electrician run a load test and check running charging voltage (~13.8–14.4V). Does it go dead overnight while parked, or while you are driving?',
    questionsBn: ['গাড়ি বন্ধ রাখলে রাতারাতি ডাউন হয়, নাকি চালাতে চালাতেও?', 'ব্যাটারিটি কতদিনের পুরোনো?'],
    questionsEn: ['Does it die overnight when parked, or while driving?', 'Roughly how old is the current battery?'],
    parts: ['alternator', 'battery'],
    serviceCategory: 'svc-ac-electrical',
  },
  engine_noise: {
    severity: 'warning',
    bn: 'ইঞ্জিন থেকে অস্বাভাবিক শব্দ আসা হালকা বিষয় (ঢিলা বেল্ট/ট্যাপেট) থেকে শুরু করে গুরুতর অভ্যন্তরীণ ক্ষয় — দুটোই হতে পারে। **লাল অয়েল লাইট জ্বললে সাথে সাথে ইঞ্জিন বন্ধ করুন।**\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ইঞ্জিন অয়েল কম বা অতিরিক্ত পুরোনো** — লুব্রিকেশন কমলে টিকটিক/ঠকঠক শব্দ হয়।\n2. **বেল্ট, পুলি বা টেনশনার ক্ষয়** — সাধারণত চিকচিক বা ঝনঝন শব্দ করে।\n3. **ভালভ ট্যাপেট বা ভেতরের বিয়ারিং (rod knock)** — ভারী ধাতব ঠকঠক হলে চালানো ঝুঁকিপূর্ণ।\n\nনিরাপদ চেক: গাড়ি ঠান্ডা ও সমতল জায়গায় রেখে ডিপস্টিকে অয়েল লেভেল দেখুন। শব্দটা কেমন — চিকচিক/হিসহিস, নাকি ভারী ঠকঠক — এবং এক্সিলারেট করলে কি বাড়ে?',
    banglish: 'Engine theke abnormal noise halka (belt/tappet) ba serious (bearing/low oil) duto-i hote pare. **Red oil light jolle shathe shathe engine off korun.**\n\n**Possible causes (likelihood onujayi):**\n1. **Engine oil kom ba puraton** — lubrication komle tick-tick ba knock noise hoy.\n2. **Belt / pulley / tensioner wear** — squealing ba rattling sound.\n3. **Valve tappet ba internal bearing knock** — heavy metallic knock hole chalano risky.\n\nGari thanda obosthay dipstick-e oil level dekhe nin. Shobdo-ta kemon — squeak/whine naki heavy knocking — ar RPM barale ki bare?',
    en: 'Abnormal engine noise can range from a simple worn belt to serious internal wear. **If the red oil-pressure light comes on, stop and turn off the engine immediately.**\n\n**Most likely causes (ranked):**\n1. **Low or overdue engine oil** — poor lubrication causes ticking or metallic clatter.\n2. **Worn serpentine belt, pulley, or tensioner** — usually squeals, chirps, or rattles.\n3. **Valve tappet wear or internal bearing knock** — heavy rhythmic knocking is serious and needs urgent inspection.\n\nWhen parked and cooled, check the oil dipstick level. Does it sound like a squeal/chirp, a light tick, or a heavy knock — and does it get louder as you accelerate?',
    questionsBn: ['শব্দটা কি চিকচিক/ঘরঘর, নাকি ভারী ঠকঠক?', 'সর্বশেষ কবে ইঞ্জিন অয়েল পরিবর্তন করেছেন?'],
    questionsEn: ['Does it sound like a squeal, light ticking, or heavy knocking?', 'Does the noise speed up with RPM / acceleration?'],
    parts: ['oil filter', 'timing belt'],
    serviceCategory: 'svc-engine-diag',
  },
  sudden_power_loss: {
    severity: 'critical',
    bn: 'হঠাৎ ইঞ্জিনের পাওয়ার কমে যাওয়া রাস্তায় বিশেষ করে ওভারটেকিংয়ের সময় **ঝুঁকিপূর্ণ**। নিরাপদভাবে ধীরে ডান/বাম পাশে সরে আসুন।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ফুয়েল সাপ্লাই বাধা (পাম্প বা ফিল্টার জ্যাম)** — লোড দিলে পর্যাপ্ত জ্বালানি পৌঁছায় না।\n2. **ইগনিশন কয়েল / স্পার্ক প্লাগ মিসফায়ার** — হঠাৎ টান কমে যায় ও কাঁপতে পারে।\n3. **সেন্সর ত্রুটি (MAF/O2/TPS) বা limp mode** — ইঞ্জিন নিজেকে সুরক্ষিত রাখতে পাওয়ার সীমিত করে।\n\nনিজে খোলার চেষ্টা না করে স্ক্যানারসহ দক্ষ মেকানিক দিয়ে চেক করান। সাথে কি কোনো **check engine light** জ্বলছে বা ইঞ্জিন কাঁপছে?',
    banglish: 'Hotat engine power kome jawa rasta-y risky. Overtaking na kore safe side-e shore ashun.\n\n**Possible causes (likelihood onujayi):**\n1. **Fuel pump/filter jam** — load dile fuel thikmoto jay na.\n2. **Ignition coil / spark plug misfire** — pickup kome jay ar engine kapte pare.\n3. **Sensor fault / limp mode** — ECU safety-r jonno power limit kore dey.\n\nScanner diye mechanic ke check koran. Sathe ki **check engine light** jolche ba engine kapche?',
    en: 'A sudden loss of engine power is **unsafe in traffic** — avoid overtaking and move safely to the side of the road.\n\n**Most likely causes (ranked):**\n1. **Fuel delivery restriction (weak pump or clogged filter)** — cannot feed the engine under acceleration.\n2. **Ignition coil / spark plug misfire** — drops power abruptly and often causes shaking.\n3. **Sensor fault (MAF/O2/throttle) triggering ECU limp mode** — intentionally limits power to protect the engine.\n\nHave a workshop run an OBD diagnostic scan rather than guessing parts. Is the check-engine light on, or is the car shaking as well?',
    questionsBn: ['ড্যাশবোর্ডে কি check engine light জ্বলছে?', 'পাওয়ার কমার সময় কি গাড়ি কাঁপছে বা বন্ধ হয়ে যাচ্ছে?'],
    questionsEn: ['Is the check-engine light on or flashing?', 'Does the engine shake or stall when power drops?'],
    parts: ['fuel filter', 'ignition coil', 'spark plug'],
    serviceCategory: 'svc-engine-diag',
  },
  ac_not_cooling: {
    severity: 'info',
    bn: 'গাড়ির AC ঠান্ডা না করা সাধারণত **গ্যাস লিক, কনডেনসার ফ্যান বা কেবিন এয়ার ফিল্টার** সমস্যার কারণে হয়।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **রেফ্রিজারেন্ট গ্যাস কম / লিক** — শুধু গ্যাস রিফিল না করে আগে লিক পরীক্ষা করানো জরুরি।\n2. **কনডেনসার ফ্যান দুর্বল বা ময়লা জমা** — বিশেষ করে জ্যামে দাঁড়ালে গরম বাতাস আসে।\n3. **AC কম্প্রেসর/ক্লাচ রিলে সমস্যা বা কেবিন ফিল্টার জ্যাম**।\n\nবাতাস কি জোরালোভাবে বের হচ্ছে (শুধু ঠান্ডা নয়), নাকি বাতাসের গতিই কম? আর গাড়ি হাইওয়েতে চললে কি কিছুটা ঠান্ডা হয়?',
    banglish: 'AC thanda na kora sadharonoto **gas leak, condenser fan ba cabin filter** issue-te hoy.\n\n**Possible causes (likelihood onujayi):**\n1. **AC gas kom / leak** — shudhu gas fill na kore leak check korano bhalo.\n2. **Condenser fan weak / moyla** — traffic-e gorom hawa ashe.\n3. **Compressor/clutch relay problem ba cabin filter jam**.\n\nHawa ki bhalo speed-e asche (shudhu thanda na), naki airflow-i kom? Highway-te cholle ki ektu thanda hoy?',
    en: 'An AC blowing warm air is most often caused by **low refrigerant (leak), weak condenser airflow, or a compressor-engagement issue**.\n\n**Most likely causes (ranked):**\n1. **Refrigerant leak / low gas** — always have leaks checked before topping up gas.\n2. **Dirty condenser or weak cooling fan** — causes warm air especially in slow traffic.\n3. **AC compressor/clutch relay fault or clogged cabin filter**.\n\nIs the airflow strong (just not cold), or weak? And does it cool slightly better while moving at steady speed?',
    questionsBn: ['বাতাস কি জোরালো আসছে শুধু ঠান্ডা নয়, নাকি ফ্লো কম?', 'হাইওয়েতে চললে কি কিছুটা ঠান্ডা হয়?'],
    questionsEn: ['Is airflow strong (just warm), or weak?', 'Does cooling improve while driving faster?'],
    parts: ['air filter', 'cooling fan'],
    serviceCategory: 'svc-cooling',
  },
  high_fuel_consumption: {
    severity: 'info',
    bn: 'তেল খরচ হঠাৎ বা অতিরিক্ত বেড়ে যাওয়া সাধারণত **দহন দক্ষতা (combustion) বা রোলিং রেজিস্ট্যান্স** সমস্যার ইঙ্গিত দেয়।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ময়লা এয়ার ফিল্টার বা ক্ষয়প্রাপ্ত স্পার্ক প্লাগ** — ইঞ্জিন ঠিকমতো শ্বাস ও স্পার্ক পায় না।\n2. **টায়ারে হাওয়া কম বা ব্রেক হালকা আটকে থাকা** — গাড়ি টানতে বেশি শক্তি লাগে।\n3. **অক্সিজেন (O2) সেন্সর / MAF সেন্সর ত্রুটি** বা অতিরিক্ত জ্যামে আইডলিং।\n\nপ্রথমে নিরাপদভাবে টায়ারের প্রেশার চেক করুন। এটা কি হঠাৎ বেড়েছে, নাকি ধীরে ধীরে — আর পিকআপ কি আগের চেয়ে কম লাগে?',
    banglish: 'Tel khoroch beshi howa sadharonoto **engine efficiency ba tyre/brake drag** theke hoy.\n\n**Possible causes (likelihood onujayi):**\n1. **Dirty air filter / worn spark plug** — combustion efficient hoy na.\n2. **Low tyre pressure ba brake drag** — gari tante beshi fuel lage.\n3. **O2/MAF sensor issue** ba heavy traffic idling.\n\nAge tyre pressure check kore dekhen. Problem-ta ki hotat shuru hoyeche, ar pickup ki kom lagche?',
    en: 'Excessive fuel consumption usually comes from **inefficient combustion or extra rolling drag**.\n\n**Most likely causes (ranked):**\n1. **Clogged air filter or worn spark plugs** — common cause in dusty Bangladesh city traffic.\n2. **Underinflated tyres or dragging brakes** — forces the engine to work harder continuously.\n3. **Faulty O2/MAF sensor or dirty fuel injectors** (plus heavy stop-and-go idling).\n\nChecking tyre pressure is a safe first step. Did the mileage drop suddenly, and does the car also feel sluggish?',
    questionsBn: ['মাইলেজ কি হঠাৎ কমেছে, নাকি ধীরে ধীরে?', 'সাথে কি পিকআপ কম বা কালো ধোঁয়া দেখা যাচ্ছে?'],
    questionsEn: ['Did fuel economy drop suddenly or gradually?', 'Is acceleration also weaker or exhaust smoky?'],
    parts: ['air filter', 'spark plug'],
    serviceCategory: 'svc-engine-diag',
  },
  high_speed_vibration: {
    severity: 'warning',
    bn: 'বেশি গতিতে গাড়ি বা স্টিয়ারিং কাঁপা **চাকা, টায়ার বা সাসপেনশনের ভারসাম্যহীনতার** লক্ষণ — দ্রুত গতিতে চালানো নিরাপদ নয়।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **হুইল ব্যালেন্সিং নষ্ট / ব্যালেন্স ওয়েট খুলে পড়া** — সাধারণত ৬০–৯০ কিমি/ঘণ্টা গতিতে সবচেয়ে বেশি কাঁপে।\n2. **টায়ারের ফোলা/অসম ক্ষয় বা বাঁকা রিম (bent rim)** — বাংলাদেশের রাস্তায় গর্তের আঘাতে প্রায়ই হয়।\n3. **সাসপেনশন বুশ, টাই-রড বা হুইল বিয়ারিং ঢিলা**।\n\nগতি কমিয়ে রাখুন এবং টায়ার শপে ব্যালেন্সিং ও রিম পরীক্ষা করান। কাঁপুনিটা কি **শুধু স্টিয়ারিংয়ে** বেশি, নাকি পুরো গাড়িতে — আর ব্রেক ধরলে কি বাড়ে?',
    banglish: 'High speed-e gari ba steering kapa **wheel, tyre ba suspension balance issue** — high speed-e chalano risky.\n\n**Possible causes (likelihood onujayi):**\n1. **Wheel out of balance** — 60–90 km/h speed-e beshi kape.\n2. **Tyre bulge/uneven wear ba bent rim** — gorthe lagle eta pray hoy.\n3. **Tie-rod, suspension bush ba wheel bearing loose**.\n\nSpeed komiye rakhun ar wheel balancing/rim check koran. Kapon-ta ki **steering-e** beshi naki puro gari-te, ar brake dhorle ki bare?',
    en: 'Vibration at high speed usually points to a **wheel, tyre, or suspension imbalance** — keep speeds conservative until checked.\n\n**Most likely causes (ranked):**\n1. **Unbalanced wheels** — classic shake around 60–100 km/h (often clears slightly above or below that band).\n2. **Bent rim or damaged/bulging tyre** — common after hitting potholes.\n3. **Worn tie-rod ends, ball joints, or wheel bearings**.\n\nDo you feel the shaking mostly in the **steering wheel** or across the whole seat/floor — and does it get worse specifically when braking?',
    questionsBn: ['কাঁপুনিটা কি স্টিয়ারিংয়ে বেশি, নাকি পুরো সিট/ফ্লোরে?', 'ব্রেক ধরলে কি কাঁপুনি বাড়ে?'],
    questionsEn: ['Do you feel it mostly in the steering wheel or the whole body/seat?', 'Does it worsen specifically when braking?'],
    parts: ['tyre', 'shock absorber'],
    serviceCategory: 'svc-suspension',
  },
  gear_shifting_problem: {
    severity: 'warning',
    bn: 'গিয়ার বদলাতে সমস্যা হওয়া **ক্লাচ/ক্যাবল (ম্যানুয়াল)** বা **ট্রান্সমিশন ফ্লুইড/সলেনয়েড (অটো/CVT)** ত্রুটির লক্ষণ।\n\n**সম্ভাব্য মূল কারণ (সম্ভাব্যতার ক্রম):**\n1. **ক্লাচ ক্যাবল/হাইড্রোলিক অ্যাডজাস্টমেন্ট বা ক্ষয়প্রাপ্ত ক্লাচ** (ম্যানুয়াল গাড়িতে)।\n2. **ট্রান্সমিশন অয়েল (ATF/CVT) কম বা পুরোনো** (অটো গাড়িতে জার্ক ও দেরিতে শিফট করে)।\n3. **গিয়ার লিংকেজ বুশ ঢিলা বা সিঙ্ক্রোনাইজার/সলেনয়েড ক্ষয়**।\n\nজোর করে গিয়ার ঠেলবেন না — এতে গিয়ারবক্স ক্ষতিগ্রস্ত হতে পারে। আপনার গাড়িটি কি **ম্যানুয়াল নাকি অটো/CVT**, এবং সমস্যাটি কি নির্দিষ্ট কোনো গিয়ারে নাকি সব গিয়ারেই হচ্ছে?',
    banglish: 'Gear shift korte problem **clutch/cable (manual)** ba **ATF/CVT fluid/solenoid (auto)** fault-er sign.\n\n**Possible causes (likelihood onujayi):**\n1. **Clutch adjustment / worn clutch** (manual-e).\n2. **Low or old ATF/CVT fluid** (auto-te jerk ar late shift kore).\n3. **Gear linkage bush / synchronizer / solenoid wear**.\n\nJore gear thelben na. Apnar gari ki **manual naki auto/CVT**, ar shob gear-e problem naki specific ekta gear-e?',
    en: 'Difficulty shifting gears usually involves the **clutch system (manual)** or **transmission fluid/solenoids (automatic/CVT)**. Do not force the lever into gear — that can damage internal teeth.\n\n**Most likely causes (ranked):**\n1. **Clutch adjustment or worn clutch hydraulics/plate** (manual).\n2. **Low or degraded ATF/CVT fluid** (automatic/CVT — causes hard shifts or jerking).\n3. **Worn shift linkage bushing, synchronizer, or valve-body solenoid**.\n\nIs your vehicle **manual or automatic/CVT**, and does it happen in every gear or just one specific gear?',
    questionsBn: ['গাড়িটি কি ম্যানুয়াল নাকি অটো/CVT?', 'সমস্যাটি কি সব গিয়ারে হচ্ছে নাকি নির্দিষ্ট একটি গিয়ারে?'],
    questionsEn: ['Is the vehicle manual or automatic/CVT?', 'Does it affect all gears or only one specific gear?'],
    parts: ['clutch plate'],
    serviceCategory: 'svc-brake-clutch',
  },
};

/**
 * Handles short, contextual follow-up replies using activeTopicId + reportedSymptoms
 * so Meku adapts instead of repeating the initial response.
 */
export function buildSmartContextualFollowUp({ activeTopicId, reportedSymptoms = [], message = '', detectedLang = 'bn' }) {
  const q = normalizeAutomotiveText(message);

  // Brake failure / soft pedal follow-ups
  if (activeTopicId === 'brake_failure' || activeTopicId === 'brake_soft_pedal' || reportedSymptoms.includes('brake_failure')) {
    const floor = /(নিচে|মেঝে|একদম.*যায়|floor|all the way|sink|bottom|niche chole|floor-e|lege)/.test(q);
    const hard = /(শক্ত|rock|hard|stiff|shokto|chap.*na)/.test(q);
    const warnLight = /(লাইট.*জ্বল|হ্যাঁ.*লাইট|warning|light.*on|light jolche|red light|yes.*light)/.test(q);

    if (floor) {
      return {
        severity: 'critical',
        topicId: 'brake_failure',
        bn: `ব্রেক পেডেল **একেবারে নিচে চলে যাওয়া** মানে প্রায় নিশ্চিতভাবে **হাইড্রোলিক চাপ তৈরি হচ্ছে না** — এটি সর্বোচ্চ জরুরি অবস্থা।\n• সবচেয়ে সম্ভাব্য: **ব্রেক ফ্লুইড লিক/শেষ** অথবা **মাস্টার সিলিন্ডার ফেইলিউর**।\n• **গাড়ি একদমই চালাবেন না।** নিরাপদে টো করে ভেরিফায়েড ব্রেক মেকানিকের কাছে নিন।${warnLight ? ' (ওয়ার্নিং লাইট জ্বলা এই ঝুঁকিটিই আরও নিশ্চিত করছে।)' : ''}`,
        banglish: `Brake pedal **ekdom niche chole jawa** mane **hydraulic pressure loss** — eta highest emergency.\n• Most likely: **brake fluid leak/shesh** ba **master cylinder failure**.\n• **Gari ekdom chalaben na.** Safe tow kore verified brake mechanic-er kache nin.${warnLight ? ' (Warning light jolche mane risk aro beshi.)' : ''}`,
        en: `A pedal sinking **all the way to the floor** strongly points to **loss of hydraulic brake pressure** — treat this as an absolute emergency.\n• Most likely: **brake fluid leak/empty reservoir** or **failed master cylinder**.\n• **Do NOT drive the vehicle.** Arrange towing to a certified brake workshop.${warnLight ? ' (The warning light further supports a hydraulic/system fault.)' : ''}`,
        serviceCategory: 'svc-brake-clutch',
        parts: ['brake caliper', 'brake pad'],
      };
    }
    if (hard) {
      return {
        severity: 'critical',
        topicId: 'brake_failure',
        bn: `পেডাল **খুব শক্ত লাগা** সাধারণত **ব্রেক বুস্টার বা ভ্যাকুয়াম লাইনের সমস্যার** ইঙ্গিত দেয় (ইঞ্জিন থেকে পাওয়ার অ্যাসিস্ট পাচ্ছে না), অথবা জ্যাম হওয়া ক্যালিপার।\n• এই অবস্থায় ব্রেক ধরতে অনেক বেশি শক্তি লাগে এবং থামার দূরত্ব বেড়ে যায় — **সতর্কভাবে থেমে মেকানিক দেখান, দ্রুত গতিতে চালাবেন না।**`,
        banglish: `Pedal **khub shokto laga** sadharonoto **brake booster / vacuum line fault** (power assist pacche na) ba jammed caliper-er sign.\n• Ei obosthay gari thamanor jonno onek jore chap dite hoy — **safe jaygay thamiye mechanic dekhan.**`,
        en: `A **rock-hard brake pedal** typically points to a **brake booster / vacuum hose failure** (loss of power assist) or a seized caliper.\n• Stopping distance increases sharply — **do NOT drive fast; stop safely and arrange inspection by a mechanic.**`,
        serviceCategory: 'svc-brake-clutch',
        parts: ['brake pad', 'brake caliper'],
      };
    }
    if (warnLight) {
      return {
        severity: 'critical',
        topicId: 'brake_failure',
        bn: `ব্রেক ওয়ার্নিং লাইট জ্বলে থাকা মানে সিস্টেম **কম ফ্লুইড, ABS/সেন্সর বা হাইড্রোলিক ত্রুটি** শনাক্ত করেছে।\n• গাড়ি চালিয়ে ঝুঁকি নেবেন না — চাকার পাশে লিক আছে কি না শুধু চোখে দেখে দ্রুত মেকানিক বা টো সার্ভিস ডাকুন।`,
        banglish: `Brake warning light jolche mane system **low fluid, ABS/sensor ba hydraulic fault** detect koreche.\n• Gari chaliye risk niben na — mechanic ba tow service dakun.`,
        en: `The illuminated brake warning light confirms the vehicle has detected a **low-fluid, hydraulic, or ABS/sensor fault**.\n• Do not keep driving — inspect visually for wheel-area fluid spots while parked and call a mechanic or tow service.`,
        serviceCategory: 'svc-brake-clutch',
        parts: ['brake pad', 'brake caliper'],
      };
    }
  }

  // Power loss / stalling follow-ups
  if (activeTopicId === 'engine_start_then_stall') {
    if (/(থাক|হ্যাঁ|চালু থাকে|stays? running|holds|yes|thake)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'engine_start_then_stall',
        bn: 'হালকা অ্যাক্সিলারেটর ধরে রাখলে চালু থাকা মানে **ফুয়েল পাম্পের চেয়ে আইডল এয়ার কন্ট্রোল (IAC) / থ্রটল বডি ময়লা বা ভ্যাকুয়াম লিক** হওয়ার সম্ভাবনা এখন সবচেয়ে বেশি।\n• মেকানিক দিয়ে থ্রটল বডি ক্লিনিং ও ভ্যাকুয়াম হোস চেক করান — তুলনামূলকভাবে সহজ ও সাশ্রয়ী মেরামত।',
        banglish: 'Accelerator halka dhore rakhle chalu thaka mane **throttle body / IAC moyla ba vacuum leak** howar chance ekhon shobcheye beshi.\n• Mechanic diye throttle body cleaning ar vacuum hose check koran.',
        en: 'Since holding light throttle keeps it running, the top suspect narrows to a **dirty throttle body / idle air control (IAC) valve or vacuum leak** rather than a dead fuel pump.\n• Have a workshop clean the throttle body and inspect vacuum hoses.',
        serviceCategory: 'svc-engine-diag',
        parts: ['air filter'],
      };
    }
    if (/(না|বন্ধ|still dies|still stalls|bondho|off hoye)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'engine_start_then_stall',
        bn: 'অ্যাক্সিলারেটর ধরলেও বন্ধ হয়ে যাওয়া **ফুয়েল প্রেশার কমে যাওয়া (ফুয়েল পাম্প/ফিল্টার) বা ক্র্যাংক/ইমোবিলাইজার কাট** নির্দেশ করে।\n• জোর করে বারবার স্টার্ট না দিয়ে স্ক্যানারসহ মেকানিক দিয়ে ফুয়েল প্রেশার ও সেন্সর পরীক্ষা করান।',
        banglish: 'Accelerator dhorleo bondho hoye jawa **fuel pump/filter pressure drop ba crank/immobilizer cut** indicate kore.\n• Scanner diye mechanic ke fuel pressure o sensor check koran.',
        en: 'If it still stalls with light throttle, that points more toward **fuel pressure loss (pump/filter), an ignition/crank sensor cut, or immobilizer shutoff**.\n• Avoid repeated cranking and have a mechanic run a fuel-pressure test and diagnostic scan.',
        serviceCategory: 'svc-engine-diag',
        parts: ['fuel filter', 'ignition coil'],
      };
    }
  }

  // Repeated battery drain follow-ups
  if (activeTopicId === 'battery_not_charging') {
    if (/(রাত|পার্ক|overnight|parked|rat|morning|সকাল)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'battery_not_charging',
        bn: 'গাড়ি পার্ক করে রাখলে রাতারাতি ডাউন হওয়া সবচেয়ে বেশি **প্যারাসাইটিক ড্রেইন (কোনো লুকানো ডিভাইস/লাইট/রিলে)** অথবা **চার্জ ধরে রাখতে অক্ষম পুরোনো ব্যাটারির** লক্ষণ।\n• অটো-ইলেকট্রিশিয়ান দিয়ে বন্ধ অবস্থায় কারেন্ট লিকেজ (amp draw test) ও ব্যাটারি লোড টেস্ট করান।',
        banglish: 'Overnight parked thakle dead howa beshirbhag **parasitic drain (tracker/light/relay)** ba **weak battery cell**-er sign.\n• Auto-electrician diye parasitic draw test ar load test koran.',
        en: 'Dying overnight while parked narrows the focus to **parasitic electrical drain** (tracker, stuck relay, cabin/trunk light) or a **battery losing reserve capacity**.\n• Ask an auto-electrician for an off-state parasitic draw test and battery load test.',
        serviceCategory: 'svc-ac-electrical',
        parts: ['battery'],
      };
    }
    if (/(চাল|driving|চলন্ত|chalate|light.*dim|লাইট.*কম)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'battery_not_charging',
        bn: 'চালাতে চালাতে ডাউন হওয়া মানে **অল্টারনেটর চার্জিং সিস্টেম ত্রুটির** সম্ভাবনা সবচেয়ে প্রবল।\n• গাড়ি হঠাৎ রাস্তায় বন্ধ হয়ে যেতে পারে — দ্রুত অটো-ইলেকট্রিশিয়ান দিয়ে অল্টারনেটর আউটপুট ও বেল্ট পরীক্ষা করান।',
        banglish: 'Chalate chalate down howa mane **alternator charging fault** shobcheye beshi sombhob.\n• Rasta-y gari bondho hoye jete pare — druto alternator output o belt check koran.',
        en: 'Dying **while driving** strongly points to an **alternator or charging-belt failure**.\n• Have it checked immediately before it stalls in traffic.',
        serviceCategory: 'svc-ac-electrical',
        parts: ['alternator'],
      };
    }
  }

  // High-speed vibration follow-ups
  if (activeTopicId === 'steering_vibration') {
    if (/(ব্রেক|brake)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'brake_vibration',
        bn: 'ব্রেক ধরলেই কাঁপুনি বাড়া মানে সাধারণ হুইল ব্যালেন্সিংয়ের চেয়ে **সামনের ব্রেক ডিস্ক বেঁকে যাওয়া (warped rotor)** বেশি সম্ভাব্য।\n• মেকানিক দিয়ে ডিস্কের পুরুত্ব ও রানাউট মেপে ডিস্ক + প্যাড সেট একসাথে পরিবর্তন বা ফেসিং করিয়ে নিন।',
        banglish: 'Brake dhorle kapon bare mane **front brake disc warped** howar chance beshi.\n• Mechanic diye rotor runout check koran; proyojon hole disc o pad set replace korun.',
        en: 'If the shake increases specifically **while braking**, suspect **warped front brake discs (rotors)** ahead of wheel balance.\n• Have a workshop measure rotor runout and inspect front pads together.',
        serviceCategory: 'svc-brake-clutch',
        parts: ['brake disc', 'brake pad'],
      };
    }
    if (/(স্টিয়ারিং|steering)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'steering_vibration',
        bn: 'শুধু স্টিয়ারিং কাঁপলে সাধারণত **সামনের চাকার ব্যালেন্সিং, রিমের বাঁক বা টাই-রড/অ্যালাইনমেন্ট** সমস্যা হয়ে থাকে — তুলনামূলকভাবে সহজে টায়ার ও অ্যালাইনমেন্ট শপে ধরা যায়।',
        banglish: 'Shudhu steering kaple sadharonoto **front wheel balancing, bent rim ba tie-rod/alignment** issue hoy — tyre shop-e druto check korano jay.',
        en: 'Shaking felt primarily in the **steering wheel** narrows it to the **front wheels** — balancing, bent rim, or front tie-rod/alignment wear.',
        serviceCategory: 'svc-suspension',
        parts: ['tyre'],
      };
    }
  }

  // Gear shifting follow-ups
  if (activeTopicId === 'gear_shift_difficulty') {
    if (/(অটো|auto|cvt|automatic)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'auto_transmission_jerking',
        bn: 'অটো/CVT গাড়িতে শিফটিং সমস্যা বা জার্ক মানে **প্রথমে ATF/CVT ফ্লুইডের লেভেল ও মান** পরীক্ষা করানো জরুরি (Toyota/Honda-র ক্ষেত্রে ভুল ফ্লুইড দিলে গিয়ারবক্সের ক্ষতি হয়)।\n• স্ক্যানার দিয়ে সলেনয়েড ও সেন্সর কোডও চেক করিয়ে নিন।',
        banglish: 'Auto/CVT gari-te shifting problem/jerk hole **age ATF/CVT fluid level o grade** check koran (vul fluid dile gearbox damage hoy).\n• Scanner diye solenoid code-o check koran.',
        en: 'On an **automatic/CVT**, start by checking **exact-spec ATF/CVT fluid level and condition** (using the wrong fluid grade can damage CVT belts/valves), followed by a transmission scan for solenoid codes.',
        serviceCategory: 'svc-brake-clutch',
        parts: [],
      };
    }
    if (/(ম্যানুয়াল|manual)/.test(q)) {
      return {
        severity: 'warning',
        topicId: 'clutch_slipping',
        bn: 'ম্যানুয়াল গাড়িতে গিয়ার শক্ত লাগলে **প্রথমে ক্লাচ ক্যাবল/ফ্লুইড ও ক্লাচ পুরো ডিসএনগেজ হচ্ছে কি না** পরীক্ষা করান — অনেক সময় ছোট অ্যাডজাস্টমেন্টেই সমাধান হয়ে যায়, পুরো ক্লাচ বদলাতে হয় না।',
        banglish: 'Manual gari-te gear shokto lagle **age clutch cable/hydraulic fluid o free play** check koran — onek somoy choto adjustment-ei thik hoye jay.',
        en: 'On a **manual gearbox**, check **clutch cable free-play or clutch hydraulic fluid** first — a clutch that is not fully disengaging makes every gear hard to select.',
        serviceCategory: 'svc-brake-clutch',
        parts: ['clutch plate'],
      };
    }
  }

  return null;
}

export function buildLocalReasonedReply({
  message,
  inquiryState = {},
  detectedLang = 'bn',
  currentSymptoms = [],
  mergedSymptoms = [],
}) {
  // 1. Multi-symptom cross-causal reasoning (combines current + previous turns!)
  if (mergedSymptoms.length >= 2) {
    const combo = detectMultiSymptomReasoning(mergedSymptoms);
    if (combo) {
      return {
        mode: 'multi-symptom',
        isFollowUp: Boolean(inquiryState?.activeTopicId),
        topicId: combo.topicId,
        severity: combo.severity,
        textBn: detectedLang === 'banglish' ? combo.banglish : combo.bn,
        textEn: combo.en,
        spokenTextBn: combo.bn.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 420),
        spokenTextEn: combo.en.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 420),
        quickReplies: detectedLang === 'en' ? combo.questionsEn : combo.questionsBn,
        parts: combo.parts || [],
        serviceCategory: combo.serviceCategory || '',
      };
    }
  }

  // 2. Contextual follow-up adaptation when activeTopicId exists and user answered a question
  if (inquiryState?.activeTopicId && currentSymptoms.length === 0) {
    const adapted = buildSmartContextualFollowUp({
      activeTopicId: inquiryState.activeTopicId,
      reportedSymptoms: mergedSymptoms,
      message,
      detectedLang,
    });
    if (adapted) {
      return {
        mode: 'contextual-followup',
        topicId: adapted.topicId,
        severity: adapted.severity,
        textBn: detectedLang === 'banglish' ? adapted.banglish : adapted.bn,
        textEn: adapted.en,
        spokenTextBn: adapted.bn.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 420),
        spokenTextEn: adapted.en.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 420),
        quickReplies: [],
        parts: adapted.parts || [],
        serviceCategory: adapted.serviceCategory || '',
      };
    }
  }

  // 3. Single primary symptom with natural, ranked Bangladeshi technician reasoning
  const priorityOrder = [
    'brake_failure',
    'brake_fluid_leak',
    'brake_soft_pedal',
    'engine_overheating',
    'coolant_leak',
    'sudden_power_loss',
    'engine_start_then_stall',
    'battery_repeated_drain',
    'engine_noise',
    'high_speed_vibration',
    'gear_shifting_problem',
    'ac_not_cooling',
    'high_fuel_consumption',
  ];

  const primary = priorityOrder.find((id) => currentSymptoms.includes(id));
  if (primary && NATURAL_SCENARIO_GUIDES[primary]) {
    const g = NATURAL_SCENARIO_GUIDES[primary];
    return {
      mode: 'scenario-reasoned',
      topicId: SYMPTOM_DETECTORS.find((d) => d.id === primary)?.topicId || primary,
      severity: g.severity,
      textBn: detectedLang === 'banglish' ? g.banglish : g.bn,
      textEn: g.en,
      spokenTextBn: g.bn.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 420),
      spokenTextEn: g.en.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 420),
      quickReplies: detectedLang === 'en' ? g.questionsEn : g.questionsBn,
      parts: g.parts || [],
      serviceCategory: g.serviceCategory || '',
    };
  }

  return null;
}

/**
 * Optional server-side LLM adapter (Gemini or OpenAI) grounded with live PartsBondhu DB context.
 * Returns null cleanly when unconfigured, in test mode, or if the upstream request fails.
 */
export async function tryLlmTechnicianReasoning({
  message,
  conversationHistory = [],
  detectedLang = 'bn',
  vehicleSummary = '',
  reportedSymptoms = [],
  liveContext = {},
}) {
  if (process.env.NODE_ENV === 'test') return null;
  const cfg = getLlmConfig();
  if (!cfg.configured) return null;

  const historyLines = Array.isArray(conversationHistory)
    ? conversationHistory
        .slice(-8)
        .map((m) => `${m.sender === 'user' ? 'User' : 'Meku'}: ${String(m.text || '').slice(0, 350)}`)
        .join('\n')
    : '';

  const contextBlock = [
    `Detected user language: ${detectedLang}`,
    vehicleSummary ? `Known vehicle: ${vehicleSummary}` : '',
    reportedSymptoms.length ? `Previously mentioned symptom tags: ${reportedSymptoms.join(', ')}` : '',
    liveContext.garages?.length
      ? `Verified nearby garages (DB): ${liveContext.garages.map((g) => `${g.name} (${g.area}, ${g.city})`).join('; ')}`
      : '',
    liveContext.mechanics?.length
      ? `Verified mechanics (DB): ${liveContext.mechanics.map((m) => `${m.fullName} (${m.area}, ${m.experienceYears}y)`).join('; ')}`
      : '',
    liveContext.parts?.length
      ? `Verified DB parts: ${liveContext.parts.map((p) => `${p.name} - BDT ${p.price}`).join('; ')}`
      : '',
    historyLines ? `Recent conversation:\n${historyLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = `${contextBlock}\n\nLatest user message: ${message}\n\nRespond directly as Meku in the detected language.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    if (cfg.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: TECH_SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 450 },
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      return text ? { text, provider: 'gemini', model: cfg.model } : null;
    }

    if (cfg.provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.35,
          max_tokens: 450,
          messages: [
            { role: 'system', content: TECH_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content?.trim();
      return text ? { text, provider: 'openai', model: cfg.model } : null;
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
  return null;
}
