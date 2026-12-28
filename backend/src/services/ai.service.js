import { pool } from '../config/db.js';
import { queryProducts } from '../models/product.model.js';
import { processUploadedPartImage } from './storage.service.js';
import { discoverShops } from './shop.service.js';
import { discoverGarages } from './garage.service.js';
import { discoverMechanics } from './mechanic.service.js';
import {
  AUTOMOTIVE_TOPICS,
  buildDiagnosticFollowUp,
  formatStructuredTroubleshootingReply,
  getTopicById,
  matchTroubleshootingTopic,
} from '../data/automotiveKnowledgeBase.js';
import {
  buildLocalReasonedReply,
  detectConversationLanguage,
  extractSymptomSignals,
  getLlmConfig,
  isExplicitPartPurchaseQuery,
  normalizeAutomotiveText,
  tryLlmTechnicianReasoning,
} from './mekuReasoner.service.js';

export function getAiProviderCapabilities() {
  const visionProvider = process.env.AI_VISION_PROVIDER && process.env.AI_VISION_PROVIDER !== 'none'
    ? process.env.AI_VISION_PROVIDER
    : process.env.GEMINI_API_KEY
    ? 'gemini-vision'
    : process.env.OPENAI_API_KEY
    ? 'openai-vision'
    : null;
  const llm = getLlmConfig();

  return {
    nlu: 'partsbondhu-automotive-reasoner-v5',
    reasoningMode: llm.configured ? 'llm-grounded' : 'local-diagnostic-reasoner',
    llmConfigured: llm.configured,
    llmProvider: llm.provider,
    knowledgeTopics: AUTOMOTIVE_TOPICS.length,
    languages: ['bn', 'en', 'banglish'],
    databaseGrounded: true,
    multiSymptomReasoning: true,
    troubleshootingEnabled: true,
    voicePipeline: {
      ttsProvider: 'edge-neural',
      banglaVoice: process.env.TTS_BANGLA_VOICE || 'bn-BD-PradeepNeural',
      englishVoice: process.env.TTS_ENGLISH_VOICE || 'en-IN-PrabhatNeural',
      asrMode: 'browser-web-speech-sequential',
    },
    visionConfigured: Boolean(visionProvider),
    visionProvider: visionProvider || 'awaiting-vision-api-key',
    setupDoc: 'Set GEMINI_API_KEY or OPENAI_API_KEY in backend/.env to enable server-side LLM chat reasoning and automated photo recognition.',
  };
}

const EMPTY_INQUIRY = {
  machineType: '',
  brand: '',
  model: '',
  year: '',
  partName: '',
  partNumber: '',
  condition: '',
  budget: '',
  location: '',
  activeTopicId: '',
  symptomSeverity: '',
  lastIntent: '',
  reportedSymptoms: [],
  detectedLang: '',
};

/**
 * Extracts slots incrementally from Bangla, Banglish, or English prompts
 */
export function extractSlotsFromText(message = '', prev = EMPTY_INQUIRY) {
  const q = message.toLowerCase();
  const next = { ...EMPTY_INQUIRY, ...prev };

  const brandRules = [
    { keys: ['yamaha', 'ইয়ামাহা', 'ইয়ামাহা'], brand: 'Yamaha', machine: 'motorcycles' },
    { keys: ['honda', 'হন্ডা', 'হোন্ডা', 'vezel', 'civic', 'grace', 'shine', 'hornet'], brand: 'Honda', machine: 'cars' },
    { keys: ['bajaj', 'বাজাজ', 'pulsar', 'পালসার'], brand: 'Bajaj', machine: 'motorcycles' },
    { keys: ['suzuki', 'সুজুকি', 'gixxer', 'জিক্সার', 'swift', 'সুইফট'], brand: 'Suzuki', machine: 'motorcycles' },
    { keys: ['toyota', 'টয়োটা', 'axio', 'এক্সিও', 'allion', 'premio', 'corolla', 'hiace'], brand: 'Toyota', machine: 'cars' },
    { keys: ['nissan', 'নিসান', 'x-trail', 'xtrail'], brand: 'Nissan', machine: 'cars' },
    { keys: ['mitsubishi', 'মিতসুবিশি', 'lancer', 'ল্যান্সার'], brand: 'Mitsubishi', machine: 'cars' },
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
    { regex: /\b(axio|allion|premio|corolla|hiace|probox|vezel|civic|grace|x-?trail|swift|lancer)\b/i, val: (m) => m[1].toLowerCase().includes('trail') ? 'X-Trail' : m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() },
    { regex: /\b(di\s*35|750|df-?1[25]|ace\s*207|6bt)\b/i, val: (m) => m[1].toUpperCase() },
  ];

  for (const mp of modelPatterns) {
    const hit = message.match(mp.regex);
    if (hit) {
      next.model = mp.val(hit);
      break;
    }
  }

  const yearMatch = message.match(/\b(19[89]\d|20[0-2]\d)\b/);
  if (yearMatch) next.year = yearMatch[1];
  if (!next.model && /\bfz\b/i.test(q)) next.model = 'FZ';

  const partRules = [
    { keys: ['brake disc', 'rotor', 'ব্রেক ডিস্ক'], part: 'Brake Disc' },
    { keys: ['brake pad', 'brake', 'ব্রেক প্যাড', 'ব্রেক'], part: 'Brake Pad' },
    { keys: ['shock absorber', 'strut', 'suspension', 'শক অ্যাবজরবার'], part: 'Shock Absorber' },
    { keys: ['alternator', 'অল্টারনেটর'], part: 'Alternator' },
    { keys: ['radiator', 'রেডিয়েটর', 'কুলিং'], part: 'Radiator' },
    { keys: ['tyre', 'tire', 'alloy wheel', 'টায়ার', 'রিম'], part: 'Tyre & Wheel' },
    { keys: ['floor mat', 'steering cover', 'ফ্লোর ম্যাট'], part: 'Interior Accessory' },
    { keys: ['ignition coil', 'ইগনিশন কয়েল'], part: 'Ignition Coil' },
    { keys: ['chain sprocket', 'chain', 'sprocket', 'চেইন', 'স্প্রকেট'], part: 'Chain Sprocket Kit' },
    { keys: ['clutch plate', 'clutch', 'klach', 'ক্লাচ'], part: 'Clutch Plate Kit' },
    { keys: ['horn', 'হর্ন'], part: 'Electric Horn' },
    { keys: ['oil filter', 'অয়েল ফিল্টার', 'অয়েল ফিল্টার'], part: 'Oil Filter' },
    { keys: ['air filter', 'এয়ার ফিল্টার'], part: 'Air Filter' },
    { keys: ['fuel filter', 'ফুয়েল ফিল্টার'], part: 'Fuel Filter' },
    { keys: ['spark plug', 'plug', 'স্পার্ক প্লাগ', 'প্লাগ'], part: 'Spark Plug' },
    { keys: ['hydraulic pump', 'hydraulic', 'হাইড্রোলিক পাম্প'], part: 'Hydraulic Lift Pump' },
    { keys: ['engine head', 'cylinder head', 'ইঞ্জিন হেড', 'সিলিন্ডার হেড'], part: 'Engine Cylinder Head' },
    { keys: ['headlight', 'হেডলাইট'], part: 'Headlight Unit' },
    { keys: ['injection pump', 'ফুয়েল পাম্প'], part: 'Fuel Injection Pump' },
    { keys: ['piston', 'পিস্টন'], part: 'Piston & Ring Kit' },
    { keys: ['carburetor', 'কার্বুরেটর'], part: 'Carburetor' },
    { keys: ['turbo', 'টার্বো'], part: 'Turbocharger' },
    { keys: ['fuel tank', 'ট্যাংক'], part: 'Fuel Tank Shell' },
  ];

  for (const pr of partRules) {
    if (pr.keys.some((k) => q.includes(k))) {
      next.partName = pr.part;
      break;
    }
  }

  if (!next.machineType) {
    if (q.includes('বাইক') || q.includes('মোটরসাইকেল') || /\b(bike|motorcycle)\b/i.test(q)) {
      next.machineType = 'motorcycles';
    } else if (q.includes('গাড়ি') || q.includes('গাড়ি') || /\b(car|sedan|microbus)\b/i.test(q)) {
      next.machineType = 'cars';
    }
  }

  const oemMatch = message.match(/\b([A-Z0-9]{2,6}-[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,4})?)\b/i);
  if (oemMatch && !/fz-?s/i.test(oemMatch[1]) && !/di-?35/i.test(oemMatch[1]) && !/df-?12/i.test(oemMatch[1])) {
    next.partNumber = oemMatch[1].toUpperCase();
  }

  if (/\b(new|oem|genuine|brand\s*new|notun)\b/i.test(q) || q.includes('নতুন') || q.includes('আসল')) {
    next.condition = 'new';
  } else if (/\b(used|reconditioned|second\s*hand|puraton|recondition)\b/i.test(q) || q.includes('ব্যবহৃত') || q.includes('রিকন্ডিশন') || q.includes('পুরাতন')) {
    next.condition = 'used';
  } else if (q.includes('যেকোনো') || /\b(any|either|both)\b/i.test(q)) {
    next.condition = 'any';
  }

  const budgetMatch = message.match(/(?:under|below|max|within|budget|moddhe|মধ্যে)\s*(?:৳|tk|bdt)?\s*(\d{3,6})/i)
    || message.match(/(\d{3,6})\s*(?:tk|taka|bdt|টাকা)\s*(?:er\s*moddhe|মধ্যে|under|below)/i);
  if (budgetMatch) {
    next.budget = budgetMatch[1];
  }

  const locKeys = [
    { key: 'bangshal', val: 'Bangshal' },
    { key: 'বংশাল', val: 'Bangshal' },
    { key: 'dholairkhal', val: 'Dholairkhal' },
    { key: 'dholai khal', val: 'Dholai Khal' },
    { key: 'ধোলাইখাল', val: 'Dholairkhal' },
    { key: 'mirpur', val: 'Mirpur' },
    { key: 'মিরপুর', val: 'Mirpur' },
    { key: 'uttara', val: 'Uttara' },
    { key: 'উত্তরা', val: 'Uttara' },
    { key: 'mohammadpur', val: 'Mohammadpur' },
    { key: 'মোহাম্মদপুর', val: 'Mohammadpur' },
    { key: 'dhanmondi', val: 'Dhanmondi' },
    { key: 'ধানমন্ডি', val: 'Dhanmondi' },
    { key: 'jatrabari', val: 'Jatrabari' },
    { key: 'যাত্রাবাড়ী', val: 'Jatrabari' },
    { key: 'narayanganj', val: 'Narayanganj' },
    { key: 'নারায়ণগঞ্জ', val: 'Narayanganj' },
    { key: 'cumilla', val: 'Cumilla' },
    { key: 'কুমিল্লা', val: 'Cumilla' },
    { key: 'gazipur', val: 'Gazipur' },
    { key: 'গাজীপুর', val: 'Gazipur' },
    { key: 'chattogram', val: 'Chattogram' },
    { key: 'chittagong', val: 'Chattogram' },
    { key: 'চট্টগ্রাম', val: 'Chattogram' },
    { key: 'narsingdi', val: 'Narsingdi' },
    { key: 'নরসিংদী', val: 'Narsingdi' },
    { key: 'dhaka', val: 'Dhaka' },
    { key: 'ঢাকা', val: 'Dhaka' },
  ];
  for (const lk of locKeys) {
    if (q.includes(lk.key)) {
      next.location = lk.val;
      break;
    }
  }

  return next;
}

async function searchMatchingRareRequests(inquiry) {
  const keywords = [inquiry.brand, inquiry.model, inquiry.partName, inquiry.partNumber]
    .map((s) => String(s || '').trim())
    .filter(Boolean);
  if (keywords.length === 0) return [];

  const likes = keywords.map(() => '(part_name LIKE ? OR brand LIKE ? OR model LIKE ? OR part_number LIKE ?)');
  const params = [];
  for (const kw of keywords) {
    const l = `%${kw}%`;
    params.push(l, l, l, l);
  }

  const [rows] = await pool.query(
    `SELECT id, brand, model, part_name AS partName, part_number AS partNumber, status
     FROM rare_part_requests
     WHERE ${likes.join(' OR ')}
     ORDER BY created_at DESC LIMIT 4`,
    params
  );
  return rows;
}

/**
 * Strictly searches the live MySQL database without fabricating results or fitment.
 */
export async function searchDatabaseParts(inquiry) {
  const brand = inquiry.brand || '';
  const model = inquiry.model || '';
  const partNumber = inquiry.partNumber || '';
  const condition = inquiry.condition === 'new' || inquiry.condition === 'used' ? inquiry.condition : '';

  const partKeywordMap = {
    'Brake Disc': 'brake disc',
    'Brake Pad': 'brake pad',
    'Shock Absorber': 'shock absorber',
    'Alternator': 'alternator',
    'Radiator': 'radiator',
    'Tyre & Wheel': 'tyre',
    'Interior Accessory': 'floor mat',
    'Ignition Coil': 'ignition coil',
    'Chain Sprocket Kit': 'sprocket',
    'Clutch Plate Kit': 'clutch',
    'Electric Horn': 'horn',
    'Oil Filter': 'oil filter',
    'Air Filter': 'air filter',
    'Fuel Filter': 'fuel filter',
    'Spark Plug': 'spark plug',
    'Hydraulic Lift Pump': 'hydraulic',
    'Engine Cylinder Head': 'head',
    'Headlight Unit': 'headlight',
    'Fuel Injection Pump': 'injection pump',
    'Piston & Ring Kit': 'piston',
    'Turbocharger': 'turbo',
    'Fuel Tank Shell': 'fuel tank',
  };

  const searchTerm = partNumber || partKeywordMap[inquiry.partName] || inquiry.partName || '';
  const normalizedModel =
    /^fz(\s|-?s)?\s*v([23])$/i.test(model)
      ? `V${model.match(/v([23])/i)[1]}`
      : model === 'FZ'
      ? 'FZ'
      : model;

  const { items } = await queryProducts({
    brand: partNumber ? '' : brand,
    model: partNumber ? '' : normalizedModel,
    partNumber,
    search: partNumber ? '' : searchTerm,
    condition,
    maxPrice: inquiry.budget || null,
    limit: 6,
  });

  return items;
}

export async function handleAiChat({
  message,
  inquiryState = {},
  vehicleContext = {},
  language = 'bn',
  actorUser = null,
  conversationHistory = [],
}) {
  const q = normalizeAutomotiveText(message);
  const detectedLang = detectConversationLanguage(message, language);
  const isBangla = language === 'bn' || detectedLang === 'bn' || detectedLang === 'banglish';
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Phase 6: Authenticated, DB-backed Repair Job Card / Diagnosis / Estimate / Invoice / Warranty / History Queries
  const hasRepairStatusIntent =
    /\b(job\s*card|repair\s*status|estimate|invoice|bill|warranty|repair\s*history|diagnosis|cost\s*break|due|payment\s*status)\b/i.test(q) ||
    q.includes('জব কার্ড') ||
    q.includes('মেরামত') ||
    q.includes('রিপেয়ার') ||
    q.includes('রিপেয়ার') ||
    q.includes('খরচ') ||
    q.includes('বিল') ||
    q.includes('ইনভয়েস') ||
    q.includes('ইনভয়েস') ||
    q.includes('এস্টিমেট') ||
    q.includes('ওয়ারেন্টি') ||
    q.includes('ওয়ারেন্টি') ||
    q.includes('হিস্ট্রি');

  if (hasRepairStatusIntent && !q.includes('difference') && !q.includes('পার্থক্য')) {
    if (!actorUser?.id) {
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: false,
        source: 'auth-required',
        outcomeState: 'not-found',
        updatedInquiry: inquiryState,
        textBn:
          'আপনার গাড়ির জব কার্ড, ডায়াগনোসিস, এস্টিমেট, বিল বা ওয়ারেন্টি তথ্য দেখতে অনুগ্রহ করে আপনার PartsBondhu অ্যাকাউন্টে লগইন করুন। নিরাপত্তার জন্য অন্য কারো রিপেয়ার তথ্য দেখানো হয় না।',
        textEn:
          'Please log in to your PartsBondhu account so I can check your verified job cards, diagnosis, estimates, invoices, or warranties. Private repair records are never exposed to unauthenticated visitors.',
        recommendedProducts: [],
        suggestedActions: [{ label: isBangla ? 'লগইন করুন' : 'Sign In', to: '/login' }],
        time: timestamp,
      };
    }

    const [jobs] = await pool.query(
      `SELECT rjc.id, rjc.job_card_number, rjc.repair_status, rjc.approval_status, rjc.diagnosis,
              rjc.repair_recommendations, g.name AS garage_name,
              cv.brand_name AS vehicle_brand, cv.model_name AS vehicle_model, cv.registration_no,
              ri.id AS invoice_id, ri.invoice_number, ri.total_amount, ri.amount_paid, ri.amount_due, ri.payment_status,
              re.id AS estimate_id, re.estimate_number, re.grand_total AS estimate_total, re.approval_status AS estimate_approval_status
       FROM repair_job_cards rjc
       LEFT JOIN garages g ON g.id = rjc.garage_id
       LEFT JOIN customer_vehicles cv ON cv.id = rjc.vehicle_id
       LEFT JOIN repair_invoices ri ON ri.job_card_id = rjc.id
       LEFT JOIN repair_estimates re ON re.job_card_id = rjc.id AND re.approval_status != 'superseded'
       WHERE rjc.customer_id = ?
       ORDER BY rjc.updated_at DESC, re.revision_number DESC
       LIMIT 3`,
      [actorUser.id]
    );

    const [warranties] = await pool.query(
      `SELECT rw.id, rw.warranty_type, rw.warranty_description, rw.end_date, rw.warranty_status, rjc.job_card_number
       FROM repair_warranties rw
       INNER JOIN repair_job_cards rjc ON rjc.id = rw.job_card_id
       WHERE rw.customer_id = ?
       ORDER BY rw.end_date DESC
       LIMIT 3`,
      [actorUser.id]
    );

    if (jobs.length === 0 && warranties.length === 0) {
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: false,
        source: 'mysql-database',
        outcomeState: 'not-found',
        updatedInquiry: inquiryState,
        textBn:
          'আপনার অ্যাকাউন্টে এখনো কোনো ডিজিটাল রিপেয়ার জব কার্ড বা ওয়ারেন্টি রেকর্ড পাওয়া যায়নি। চাইলে ভেরিফায়েড গ্যারেজে সার্ভিস বুক করতে পারেন।',
        textEn:
          'No digital repair job cards or warranties were found on your account yet. You can book a verified garage service anytime.',
        recommendedProducts: [],
        suggestedActions: [
          { label: isBangla ? 'সার্ভিস বুক করুন' : 'Book a Service', to: '/book-service' },
          { label: isBangla ? 'কাস্টমার ড্যাশবোর্ড' : 'Customer Dashboard', to: '/dashboard/customer' },
        ],
        time: timestamp,
      };
    }

    const jobLinesBn = jobs.map(
      (j) =>
        `• **${j.job_card_number}** (${[j.vehicle_brand, j.vehicle_model].filter(Boolean).join(' ') || 'গাড়ি'}) — অবস্থা: **${j.repair_status}**${
          j.diagnosis ? `\n  ডায়াগনোসিস: ${j.diagnosis}` : ''
        }${
          j.estimate_number ? `\n  এস্টিমেট (${j.estimate_number}): BDT ${Number(j.estimate_total).toLocaleString()} [${j.estimate_approval_status}]` : ''
        }${
          j.invoice_number ? `\n  ইনভয়েস (${j.invoice_number}): মোট BDT ${Number(j.total_amount).toLocaleString()} | বাকি BDT ${Number(j.amount_due).toLocaleString()} (${j.payment_status})` : ''
        }`
    );

    const jobLinesEn = jobs.map(
      (j) =>
        `• **${j.job_card_number}** (${[j.vehicle_brand, j.vehicle_model].filter(Boolean).join(' ') || 'Vehicle'}) — Status: **${j.repair_status}**${
          j.diagnosis ? `\n  Diagnosis: ${j.diagnosis}` : ''
        }${
          j.estimate_number ? `\n  Estimate (${j.estimate_number}): BDT ${Number(j.estimate_total).toLocaleString()} [${j.estimate_approval_status}]` : ''
        }${
          j.invoice_number ? `\n  Invoice (${j.invoice_number}): Total BDT ${Number(j.total_amount).toLocaleString()} | Due BDT ${Number(j.amount_due).toLocaleString()} (${j.payment_status})` : ''
        }`
    );

    const warLinesBn = warranties.map(
      (w) => `• ওয়ারেন্টি (${w.job_card_number}): ${w.warranty_description} — মেয়াদ ${String(w.end_date).slice(0, 10)} (${w.warranty_status})`
    );
    const warLinesEn = warranties.map(
      (w) => `• Warranty (${w.job_card_number}): ${w.warranty_description} — Valid until ${String(w.end_date).slice(0, 10)} (${w.warranty_status})`
    );

    const actions = [];
    if (jobs[0]) {
      actions.push({ label: isBangla ? `জব কার্ড ${jobs[0].job_card_number} দেখুন` : `Open ${jobs[0].job_card_number}`, to: `/repair-jobs/${jobs[0].id}` });
    }
    actions.push({ label: isBangla ? 'ড্যাশবোর্ডে যান' : 'Customer Dashboard', to: '/dashboard/customer' });

    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
      outcomeState: 'success',
      updatedInquiry: inquiryState,
      textBn: `আপনার অ্যাকাউন্টের সর্বশেষ ডাটাবেজ-ভেরিফায়েড রিপেয়ার তথ্য:\n\n${[...jobLinesBn, ...warLinesBn].join('\n')}`,
      textEn: `Here is your live database-verified repair, estimate, invoice & warranty summary:\n\n${[...jobLinesEn, ...warLinesEn].join('\n')}`,
      recommendedProducts: [],
      repairContext: { jobs, warranties },
      suggestedActions: actions,
      time: timestamp,
    };
  }

  if (/^(hi|hello|hey|assalamu|salam|হ্যালো|হাই|সালাম|আসসালামু)/i.test(q) && q.split(/\s+/).length <= 6) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
      outcomeState: 'greeting',
      updatedInquiry: { ...EMPTY_INQUIRY, ...inquiryState },
      textBn: 'আসসালামু আলাইকুম! আমি মেকু (Meku)। আপনার গাড়ি বা বাইকের কোন পার্টসটি খুঁজে দিচ্ছি?',
      textEn: "Hello! I'm Meku, your PartsBondhu mechanic. What part are you looking for today?",
      quickReplies: isBangla
        ? ['Yamaha FZ er brake pad lagbe.', 'আমার Toyota Axio 2015 এর brake pad লাগবে।']
        : ['I need a clutch plate for Bajaj Pulsar 150', 'What is the difference between OEM and aftermarket parts?'],
      recommendedProducts: [],
      suggestedActions: [],
      time: timestamp,
    };
  }

  const isEducationalOemQuery =
    (q.includes('difference') || q.includes('vs') || q.includes('aftermarket') || q.includes('পার্থক্য') || q.includes('নতুন বনাম')) ||
    (q.includes('oem') && !q.includes('only') && !inquiryState?.partName);
  if (isEducationalOemQuery) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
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

  const baseline = {
    ...EMPTY_INQUIRY,
    ...inquiryState,
    brand: inquiryState.brand || vehicleContext.brand || '',
    model: inquiryState.model || vehicleContext.model || '',
    year: inquiryState.year || vehicleContext.year || '',
  };

  // Load authenticated user's saved default vehicle when no vehicle context is set yet
  let savedVehicle = null;
  if (actorUser?.id && !baseline.brand) {
    try {
      const [[veh]] = await pool.query(
        `SELECT id, machine_category_id, brand_name, model_name, vehicle_year, registration_no
         FROM customer_vehicles
         WHERE user_id = ?
         ORDER BY is_default DESC, updated_at DESC
         LIMIT 1`,
        [actorUser.id]
      );
      if (veh) {
        savedVehicle = veh;
        if (!baseline.brand && veh.brand_name) baseline.brand = veh.brand_name;
        if (!baseline.model && veh.model_name) baseline.model = veh.model_name;
        if (!baseline.year && veh.vehicle_year) baseline.year = String(veh.vehicle_year);
        if (!baseline.machineType && veh.machine_category_id) baseline.machineType = veh.machine_category_id;
      }
    } catch {
      // ignore optional saved vehicle lookup failure
    }
  }

  const updated = extractSlotsFromText(message, baseline);
  const { current: currentSymptoms, merged: mergedSymptoms } = extractSymptomSignals(
    message,
    inquiryState?.reportedSymptoms || []
  );
  const explicitPartPurchase = isExplicitPartPurchaseQuery(message);
  const hasAnyActiveSymptom = currentSymptoms.length > 0;

  // -------------------------------------------------------------------------
  // 1) Smart Multi-Symptom Reasoning, Safety-Critical Priority & Follow-Ups
  //    ALWAYS runs BEFORE spare-part shopping so critical issues like
  //    "গাড়ির ব্রেক কাজ করছে না" are never misread as "buy brake pad".
  // -------------------------------------------------------------------------
  const smartReasoned =
    (!explicitPartPurchase || currentSymptoms.some((s) => ['brake_failure', 'brake_fluid_leak', 'brake_soft_pedal', 'engine_overheating', 'coolant_leak', 'sudden_power_loss'].includes(s)))
      ? buildLocalReasonedReply({
          message,
          inquiryState,
          detectedLang,
          currentSymptoms,
          mergedSymptoms,
        })
      : null;

  if (smartReasoned && (smartReasoned.mode !== 'contextual-followup' || inquiryState?.activeTopicId)) {
    const cityFilter = ['Dhaka', 'Gazipur', 'Chattogram', 'Narsingdi', 'Narayanganj', 'Cumilla', 'Sylhet'].includes(updated.location)
      ? updated.location
      : '';
    const areaFilter = updated.location && !cityFilter ? updated.location : '';

    const [verifiedGarages, verifiedMechanics] = await Promise.all([
      discoverGarages({
        city: cityFilter,
        area: areaFilter,
        serviceCategory: smartReasoned.serviceCategory || '',
        vehicleCategory: updated.machineType || '',
        verifiedOnly: true,
      }).catch(() => []),
      discoverMechanics({
        city: cityFilter,
        area: areaFilter,
        specialty: smartReasoned.serviceCategory || '',
        vehicleCategory: updated.machineType || '',
      }).catch(() => []),
    ]);

    let liveParts = [];
    if (updated.brand && updated.model && smartReasoned.parts?.[0]) {
      try {
        const partRes = await queryProducts({
          brand: updated.brand,
          model: updated.model,
          search: smartReasoned.parts[0],
          limit: 3,
        });
        liveParts = partRes.items || [];
      } catch {
        liveParts = [];
      }
    }

    // Optional server-side LLM enrichment when GEMINI_API_KEY / OPENAI_API_KEY is configured
    const llmReply = await tryLlmTechnicianReasoning({
      message,
      conversationHistory,
      detectedLang,
      vehicleSummary: [updated.brand, updated.model, updated.year].filter(Boolean).join(' '),
      reportedSymptoms: mergedSymptoms,
      liveContext: {
        garages: verifiedGarages.slice(0, 2),
        mechanics: verifiedMechanics.slice(0, 2),
        parts: liveParts,
      },
    });

    const finalTextBn = llmReply && (detectedLang === 'bn' || detectedLang === 'banglish') ? llmReply.text : smartReasoned.textBn;
    const finalTextEn = llmReply && detectedLang === 'en' ? llmReply.text : smartReasoned.textEn;

    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: llmReply ? `llm-${llmReply.provider}` : 'mysql-database',
      reasoningMode: llmReply ? 'llm-grounded' : smartReasoned.mode,
      outcomeState: smartReasoned.severity === 'critical' ? 'not-found' : 'speaking',
      topicId: smartReasoned.topicId,
      severity: smartReasoned.severity,
      detectedLanguage: detectedLang,
      updatedInquiry: {
        ...updated,
        partName: '', // Do not carry a symptom keyword like "brake" into part-shopping slots
        activeTopicId: smartReasoned.topicId,
        symptomSeverity: smartReasoned.severity,
        lastIntent:
          smartReasoned.mode === 'contextual-followup' || smartReasoned.isFollowUp
            ? 'troubleshooting_followup'
            : 'troubleshooting',
        reportedSymptoms: mergedSymptoms,
        detectedLang,
      },
      textBn: finalTextBn,
      textEn: finalTextEn,
      spokenTextBn: smartReasoned.spokenTextBn,
      spokenTextEn: smartReasoned.spokenTextEn,
      quickReplies: smartReasoned.quickReplies || [],
      safetyNotice:
        smartReasoned.severity === 'critical'
          ? (detectedLang === 'en'
              ? 'Safety-critical issue: Do not drive an unsafe vehicle. Arrange qualified inspection or towing.'
              : detectedLang === 'banglish'
                ? 'Safety-critical somossa: Gari chaliye risk niben na — safe jaygay theme mechanic ba tow dakun.'
                : 'গুরুত্বপূর্ণ নিরাপত্তা সতর্কতা: ঝুঁকিপূর্ণ অবস্থায় গাড়ি চালাবেন না — দক্ষ মেকানিক বা টো সার্ভিস ডাকুন।')
          : undefined,
      recommendedProducts: liveParts.map((p) => ({
        ...p,
        aiFitmentNote: `Related part for ${updated.brand} ${updated.model} (verify before purchase)`,
      })),
      recommendedGarages: verifiedGarages.slice(0, 2),
      recommendedMechanics: verifiedMechanics.slice(0, 2),
      suggestedActions: [
        { label: isBangla ? 'গ্যারেজ দেখুন' : 'Browse Garages', to: '/garages' },
        { label: isBangla ? 'মেকানিক খুঁজুন' : 'Find a Mechanic', to: '/mechanics' },
        { label: isBangla ? 'সার্ভিস বুক করুন' : 'Book Service', to: '/book-service' },
      ],
      time: timestamp,
    };
  }

  // -------------------------------------------------------------------------
  // Automotive Troubleshooting Follow-Up Narrowing (remembers activeTopicId)
  // -------------------------------------------------------------------------
  if (inquiryState?.activeTopicId && !hasAnyActiveSymptom) {
    const prevTopic = getTopicById(inquiryState.activeTopicId);
    if (prevTopic) {
      const followUp = buildDiagnosticFollowUp({ topic: prevTopic, message, isBangla });
      if (followUp) {
        const cityFilter = ['Dhaka', 'Gazipur', 'Chattogram', 'Narsingdi', 'Narayanganj', 'Cumilla', 'Sylhet'].includes(updated.location)
          ? updated.location
          : '';
        const areaFilter = updated.location && !cityFilter ? updated.location : '';
        const [garages, mechanics] = await Promise.all([
          discoverGarages({
            city: cityFilter,
            area: areaFilter,
            serviceCategory: prevTopic.serviceCategory || '',
            vehicleCategory: prevTopic.vehicleType === 'any' ? '' : prevTopic.vehicleType,
          }).catch(() => []),
          discoverMechanics({
            city: cityFilter,
            area: areaFilter,
            specialty: prevTopic.serviceCategory || '',
            vehicleCategory: prevTopic.vehicleType === 'any' ? '' : prevTopic.vehicleType,
          }).catch(() => []),
        ]);

        const topGarages = garages.slice(0, 2);
        const topMechanics = mechanics.slice(0, 2);

        return {
          id: `meku-${Date.now()}`,
          sender: 'ai',
          isDemo: false,
          source: 'mysql-database',
          outcomeState: prevTopic.severity === 'critical' ? 'not-found' : 'speaking',
          topicId: prevTopic.id,
          severity: prevTopic.severity,
          detectedLanguage: detectedLang,
          updatedInquiry: {
            ...updated,
            activeTopicId: prevTopic.id,
            symptomSeverity: prevTopic.severity,
            lastIntent: 'troubleshooting_followup',
            reportedSymptoms: mergedSymptoms,
            detectedLang,
          },
          textBn: followUp.textBn,
          textEn: followUp.textEn,
          spokenTextBn: followUp.textBn,
          spokenTextEn: followUp.textEn,
          safetyNotice: prevTopic.severity === 'critical'
            ? (isBangla ? prevTopic.safetyWarningsBn[0] : prevTopic.safetyWarningsEn[0])
            : undefined,
          recommendedGarages: topGarages,
          recommendedMechanics: topMechanics,
          recommendedProducts: [],
          suggestedActions: [
            { label: isBangla ? 'গ্যারেজ খুঁজুন' : 'Browse Garages', to: '/garages' },
            { label: isBangla ? 'মেকানিক খুঁজুন' : 'Find a Mechanic', to: '/mechanics' },
            { label: isBangla ? 'সার্ভিস বুক করুন' : 'Book Service', to: '/book-service' },
          ],
          time: timestamp,
        };
      }
    }
  }

  // -------------------------------------------------------------------------
  // Automotive Troubleshooting Knowledge Base Match (Bangla / Banglish / EN)
  // -------------------------------------------------------------------------
  const matchedTopic = matchTroubleshootingTopic(message, updated);
  if (matchedTopic) {
    const { textBn, textEn } = formatStructuredTroubleshootingReply(matchedTopic);
    const cityFilter = ['Dhaka', 'Gazipur', 'Chattogram', 'Narsingdi', 'Narayanganj', 'Cumilla', 'Sylhet'].includes(updated.location)
      ? updated.location
      : '';
    const areaFilter = updated.location && !cityFilter ? updated.location : '';

    const [verifiedGarages, verifiedMechanics] = await Promise.all([
      discoverGarages({
        city: cityFilter,
        area: areaFilter,
        serviceCategory: matchedTopic.serviceCategory || '',
        vehicleCategory: matchedTopic.vehicleType === 'any' ? '' : matchedTopic.vehicleType,
        verifiedOnly: true,
      }).catch(() => []),
      discoverMechanics({
        city: cityFilter,
        area: areaFilter,
        specialty: matchedTopic.serviceCategory || '',
        vehicleCategory: matchedTopic.vehicleType === 'any' ? '' : matchedTopic.vehicleType,
      }).catch(() => []),
    ]);

    // Only suggest parts from live MySQL if brand/model is known (never guess vehicle compatibility!)
    let liveParts = [];
    if (updated.brand && updated.model && matchedTopic.partSearchTerms?.length > 0) {
      try {
        const partRes = await queryProducts({
          brand: updated.brand,
          model: updated.model,
          search: matchedTopic.partSearchTerms[0],
          limit: 3,
        });
        liveParts = partRes.items || [];
      } catch {
        liveParts = [];
      }
    }

    const spokenTextBn = `${matchedTopic.titleBn}। ${matchedTopic.meaningBn} ${
      matchedTopic.severity === 'critical' ? matchedTopic.safetyWarningsBn[0] + ' ' : ''
    }নিশ্চিতভাবে বুঝতে বলুন: ${matchedTopic.questionsBn[0]}`;
    const spokenTextEn = `${matchedTopic.titleEn}. ${matchedTopic.meaningEn} ${
      matchedTopic.severity === 'critical' ? matchedTopic.safetyWarningsEn[0] + ' ' : ''
    }To narrow it down: ${matchedTopic.questionsEn[0]}`;

    const vehicleNoteBn = savedVehicle
      ? `\n\n_আপনার সেভ করা গাড়ি: ${savedVehicle.brand_name} ${savedVehicle.model_name}${savedVehicle.vehicle_year ? ` (${savedVehicle.vehicle_year})` : ''}।_`
      : '';
    const vehicleNoteEn = savedVehicle
      ? `\n\n_Using your saved vehicle: ${savedVehicle.brand_name} ${savedVehicle.model_name}${savedVehicle.vehicle_year ? ` (${savedVehicle.vehicle_year})` : ''}._`
      : '';

    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
      outcomeState: matchedTopic.severity === 'critical' ? 'not-found' : 'speaking',
      topicId: matchedTopic.id,
      severity: matchedTopic.severity,
      updatedInquiry: {
        ...updated,
        activeTopicId: matchedTopic.id,
        symptomSeverity: matchedTopic.severity,
        lastIntent: 'troubleshooting',
      },
      textBn: `${textBn}${vehicleNoteBn}`,
      textEn: `${textEn}${vehicleNoteEn}`,
      spokenTextBn,
      spokenTextEn,
      quickReplies: isBangla ? matchedTopic.questionsBn.slice(0, 2) : matchedTopic.questionsEn.slice(0, 2),
      safetyNotice:
        matchedTopic.severity === 'critical'
          ? (isBangla ? matchedTopic.safetyWarningsBn[0] : matchedTopic.safetyWarningsEn[0])
          : undefined,
      recommendedProducts: liveParts.map((p) => ({
        ...p,
        aiFitmentNote: `Related part for ${updated.brand} ${updated.model} (verify before purchase)`,
      })),
      recommendedGarages: verifiedGarages.slice(0, 2),
      recommendedMechanics: verifiedMechanics.slice(0, 2),
      suggestedActions: [
        { label: isBangla ? 'গ্যারেজ দেখুন' : 'Browse Garages', to: '/garages' },
        { label: isBangla ? 'মেকানিক খুঁজুন' : 'Find a Mechanic', to: '/mechanics' },
        { label: isBangla ? 'সার্ভিস বুক করুন' : 'Book Service', to: '/book-service' },
        ...(matchedTopic.partSearchTerms?.[0]
          ? [{ label: isBangla ? 'সংশ্লিষ্ট পার্টস দেখুন' : 'Search Related Parts', to: `/marketplace?search=${encodeURIComponent(matchedTopic.partSearchTerms[0])}` }]
          : []),
      ],
      time: timestamp,
    };
  }

  const hasServiceProviderIntent =
    /\b(garage|mechanic|workshop|repair|service|servicing|tune.?up|mistri|mestry|breakdown|ac\s*repair|efi|scan)\b/i.test(q) ||
    q.includes('গ্যারেজ') ||
    q.includes('মেকানিক') ||
    q.includes('মিস্ত্রি') ||
    q.includes('মেরামত') ||
    q.includes('সার্ভিসিং') ||
    q.includes('নষ্ট');

  if (hasServiceProviderIntent && !updated.partName && !updated.partNumber) {
    const cityFilter = ['Dhaka', 'Gazipur', 'Chattogram', 'Narsingdi', 'Narayanganj', 'Cumilla', 'Sylhet'].includes(updated.location)
      ? updated.location
      : '';
    const areaFilter = updated.location && !cityFilter ? updated.location : '';

    const [verifiedGarages, verifiedMechanics] = await Promise.all([
      discoverGarages({
        city: cityFilter,
        area: areaFilter,
        brand: updated.brand || '',
        vehicleCategory: updated.machineType || '',
        verifiedOnly: true,
      }),
      discoverMechanics({
        city: cityFilter,
        area: areaFilter,
        brand: updated.brand || '',
        vehicleCategory: updated.machineType || '',
        availableOnly: true,
      }),
    ]);

    const topGarages = verifiedGarages.slice(0, 3);
    const topMechanics = verifiedMechanics.slice(0, 3);
    const hasProviders = topGarages.length > 0 || topMechanics.length > 0;

    const garLinesBn = topGarages.map(
      (g) => `• **${g.name}** (${g.area}, ${g.city}) — ${g.services?.length || 0}টি সার্ভিস | কল: ${g.contactPhone}`
    );
    const mechLinesBn = topMechanics.map(
      (m) => `• **${m.fullName}** (${m.area}, ${m.city}) — ${m.experienceYears} বছরের অভিজ্ঞতা | কল: ${m.phone}`
    );
    const garLinesEn = topGarages.map(
      (g) => `• **${g.name}** (${g.area}, ${g.city}) — ${g.services?.length || 0} services | Tel: ${g.contactPhone}`
    );
    const mechLinesEn = topMechanics.map(
      (m) => `• **${m.fullName}** (${m.area}, ${m.city}) — ${m.experienceYears} yrs exp | Tel: ${m.phone}`
    );

    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
      outcomeState: hasProviders ? 'success' : 'not-found',
      updatedInquiry: updated,
      textBn: hasProviders
        ? `আমাদের ভেরিফায়েড PartsBondhu সার্ভিস নেটওয়ার্কে নিচের যাচাইকৃত গ্যারেজ ও মেকানিক পাওয়া গেছে:\n\n${[...garLinesBn, ...mechLinesBn].join('\n')}`
        : 'এই মুহূর্তে আপনার নির্দিষ্ট ফিল্টার অনুযায়ী কোনো ভেরিফায়েড গ্যারেজ বা মেকানিক পাওয়া যায়নি। সব ভেরিফায়েড গ্যারেজ ও মেকানিক ব্রাউজ করুন।',
      textEn: hasProviders
        ? `Here are verified garages & mechanics directly from the live PartsBondhu Service Network:\n\n${[...garLinesEn, ...mechLinesEn].join('\n')}`
        : 'No verified garages or mechanics matched those exact filters right now. Explore all approved service providers below.',
      recommendedGarages: topGarages,
      recommendedMechanics: topMechanics,
      recommendedProducts: [],
      suggestedActions: [
        { label: isBangla ? 'ভেরিফায়েড গ্যারেজ দেখুন' : 'Browse Verified Garages', to: '/garages' },
        { label: isBangla ? 'মেকানিক খুঁজুন' : 'Find a Mechanic', to: '/mechanics' },
        { label: isBangla ? 'সার্ভিস বুক করুন' : 'Book a Service', to: '/book-service' },
      ],
      time: timestamp,
    };
  }

  const hasShopIntent =
    q.includes('shop') || q.includes('dokan') || q.includes('kothay') || q.includes('hub') ||
    q.includes('দোকান') || q.includes('কোথায়') || q.includes('কোথায়') || q.includes('হাব');
  const isPureShopQuery = hasShopIntent && !updated.partName && !updated.partNumber;

  if (isPureShopQuery) {
    const shops = await discoverShops({
      city: ['Dhaka', 'Gazipur', 'Chattogram', 'Narsingdi'].includes(updated.location) ? updated.location : '',
      search: updated.location && !['Dhaka', 'Gazipur', 'Chattogram', 'Narsingdi'].includes(updated.location) ? updated.location : updated.brand || '',
    });
    const topShops = shops.slice(0, 4);
    const shopSummaryBn = topShops.map((s) => `• **${s.name}** (${s.location}) — ${s.productsCount} পার্টস | কল: ${s.phone}`).join('\n');
    const shopSummaryEn = topShops.map((s) => `• **${s.name}** (${s.location}) — ${s.productsCount} parts | Tel: ${s.phone}`).join('\n');

    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
      outcomeState: topShops.length > 0 ? 'success' : 'not-found',
      updatedInquiry: updated,
      textBn: topShops.length > 0
        ? `আমাদের ডাটাবেজে নিচের ভেরিফায়েড স্পেয়ার পার্টস দোকানগুলো পাওয়া গেছে:\n\n${shopSummaryBn}`
        : 'নির্দিষ্ট এলাকায় কোনো ভেরিফায়েড দোকান পাওয়া যায়নি। সব দোকান দেখতে Find a Shop পেজ দেখুন।',
      textEn: topShops.length > 0
        ? `Here are verified spare-parts shops from our live PartsBondhu database:\n\n${shopSummaryEn}`
        : 'No matching verified shops found for that area. Browse all hubs on Find a Shop.',
      recommendedShops: topShops,
      recommendedProducts: [],
      suggestedActions: [{ label: isBangla ? 'দোকানগুলো দেখুন' : 'Explore All Shops', to: '/shops' }],
      time: timestamp,
    };
  }

  const hasSearchIntent = Boolean(updated.partName || updated.brand || updated.partNumber);

  if (hasSearchIntent && !updated.partNumber) {
    if (!updated.brand) {
      const quickBrands =
        updated.machineType === 'cars'
          ? ['Toyota Axio 2015', 'Toyota Corolla 2018', 'Honda Civic 2017']
          : ['Yamaha FZ V2', 'Honda CB Shine', 'Bajaj Pulsar 150'];
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: false,
        source: 'mysql-database',
        outcomeState: 'speaking',
        updatedInquiry: updated,
        textBn: `ঠিক আছে! সঠিক ফিটমেন্ট নিশ্চিত করতে আপনার ${updated.machineType === 'cars' ? 'গাড়ির' : 'বাইকের'} **ব্র্যান্ড, মডেল এবং সাল** বলবেন? (যেমন: ${quickBrands[0]})`,
        textEn: `Got it! To suggest compatible parts accurately, please tell me your ${updated.machineType === 'cars' ? 'car' : 'motorcycle'} **make, model, and year** (e.g., ${quickBrands[0]}).`,
        quickReplies: quickBrands,
        recommendedProducts: [],
        suggestedActions: [],
        time: timestamp,
      };
    }

    if ((!updated.model && !updated.year) || (updated.model === 'FZ' && !updated.year)) {
      const subjectLabel = updated.model === 'FZ' ? `${updated.brand} FZ` : updated.brand;
      const quickModels =
        updated.brand.toLowerCase() === 'yamaha'
          ? ['2022 model', 'FZ-S V2 (2018)', 'FZ-S V3']
          : updated.brand.toLowerCase() === 'toyota'
            ? ['Axio 2015', 'Allion 2016']
            : ['Pulsar 150', 'CB Shine (2019)'];

      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: false,
        source: 'mysql-database',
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

    if (!updated.condition) {
      const targetDesc = `${updated.brand || ''} ${updated.model || ''} ${updated.year || ''}`.trim();
      const partLabel = updated.partName || (isBangla ? 'পার্টস' : 'part');
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: false,
        source: 'mysql-database',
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

  if (hasSearchIntent) {
    const matches = await searchDatabaseParts(updated);
    const targetDesc = `${updated.brand || ''} ${updated.model || ''} ${updated.year || ''}`.trim();

    if (matches.length > 0) {
      return {
        id: `meku-${Date.now()}`,
        sender: 'ai',
        isDemo: false,
        source: 'mysql-database',
        outcomeState: 'success',
        updatedInquiry: { ...EMPTY_INQUIRY, brand: updated.brand, model: updated.model, year: updated.year, machineType: updated.machineType },
        textBn: `বুঝেছি! আমাদের PartsBondhu ডাটাবেজে আপনার **${targetDesc}**-এর জন্য **${matches.length}টি** যাচাইকৃত পার্টস পাওয়া গেছে। বিস্তারিত দেখে অর্ডার নিশ্চিত করতে পারবেন।`,
        textEn: `Found **${matches.length}** matching listing(s) in our PartsBondhu MySQL database for **${targetDesc}**. Review verified compatibility and stock below before adding to cart.`,
        recommendedProducts: matches.map((p) => ({
          ...p,
          aiFitmentNote: `Database Match for ${p.brandName || p.brand} ${p.model} (${p.condition === 'new' ? 'New OEM' : 'Grade-A Used'})`,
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

    const rareMatches = await searchMatchingRareRequests(updated);
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: 'mysql-database',
      outcomeState: 'not-found',
      updatedInquiry: { ...EMPTY_INQUIRY, brand: updated.brand, model: updated.model, year: updated.year, machineType: updated.machineType },
      textBn: rareMatches.length > 0
        ? `আমাদের নিয়মিত স্টকে **${targetDesc}**-এর **${updated.partName || 'এই পার্টস'}** নেই, তবে Rare Parts নেটওয়ার্কে মিল থাকা রিকোয়েস্ট (${rareMatches[0].partName}) রয়েছে। আপনি সরাসরি Rare Parts Request পাঠাতে পারেন।`
        : `দুঃখিত, আমাদের ডাটাবেজে **${targetDesc}**-এর জন্য **${updated.partName || 'এই পার্টস'}** তালিকাভুক্ত নেই। ভুল তথ্য না দেখিয়ে পরামর্শ দেব **Rare Parts Request** ব্যবহার করতে।`,
      textEn: rareMatches.length > 0
        ? `No regular inventory listing matched **${updated.partName || 'part'}** for **${targetDesc}**, though ${rareMatches.length} related request(s) exist in our Rare Parts Network. Submit a Rare Parts Request for seller quotes.`
        : `Sorry — our database currently has no verified listing for **${updated.partName || 'part'}** matching **${targetDesc}**. Rather than guessing compatibility, please submit a **Rare Parts Request**.`,
      recommendedProducts: [],
      matchedRareRequests: rareMatches,
      suggestedActions: [
        { label: isBangla ? 'বিরল পার্টস রিকোয়েস্ট পাঠান' : 'Submit Rare Parts Request', to: '/rare-parts-request' },
        { label: isBangla ? 'ভেরিফায়েড দোকান খুঁজুন' : 'Find Verified Shops', to: '/shops' },
      ],
      time: timestamp,
    };
  }

  // Optional server-side LLM fallback for unfamiliar / nuanced queries when API key exists
  const llmFallback = await tryLlmTechnicianReasoning({
    message,
    conversationHistory,
    detectedLang,
    vehicleSummary: [updated.brand, updated.model, updated.year].filter(Boolean).join(' '),
    reportedSymptoms: mergedSymptoms,
    liveContext: {},
  });

  if (llmFallback) {
    return {
      id: `meku-${Date.now()}`,
      sender: 'ai',
      isDemo: false,
      source: `llm-${llmFallback.provider}`,
      reasoningMode: 'llm-grounded',
      outcomeState: 'speaking',
      detectedLanguage: detectedLang,
      updatedInquiry: { ...updated, reportedSymptoms: mergedSymptoms, detectedLang },
      textBn: llmFallback.text,
      textEn: llmFallback.text,
      spokenTextBn: llmFallback.text.slice(0, 400),
      spokenTextEn: llmFallback.text.slice(0, 400),
      recommendedProducts: [],
      suggestedActions: [
        { label: isBangla ? 'গ্যারেজ খুঁজুন' : 'Browse Garages', to: '/garages' },
        { label: isBangla ? 'সব পার্টস দেখুন' : 'Browse Marketplace', to: '/marketplace' },
      ],
      time: timestamp,
    };
  }

  // Honest, context-aware uncertainty fallback — avoids repetitive generic intro phrases!
  const alreadyHasContext = Boolean(inquiryState?.activeTopicId || mergedSymptoms.length > 0 || conversationHistory.length > 1);
  return {
    id: `meku-${Date.now()}`,
    sender: 'ai',
    isDemo: false,
    source: 'mysql-database',
    reasoningMode: 'uncertainty-clarification',
    outcomeState: 'speaking',
    detectedLanguage: detectedLang,
    updatedInquiry: { ...updated, reportedSymptoms: mergedSymptoms, detectedLang },
    textBn: detectedLang === 'banglish'
      ? (alreadyHasContext
          ? 'Ekhono puro sure hoye cause bola jacche na — problem-ta kokhon beshi hoy (chola obosthay, start-er somoy, naki brake/gear use korle) ebong kono warning light/sound ache ki na bolun?'
          : 'Apnar kothata ektu clear kore bolle bhalo help korte parbo: gari ba bike-e thik ki symptom dekhchen (jamon start, brake, overheat, sound, AC, naki kono specific part lagbe)?')
      : (alreadyHasContext
          ? 'সরাসরি না দেখে ও পর্যাপ্ত লক্ষণ ছাড়া নিশ্চিত কারণ বলা সম্ভব নয়। সমস্যাটি **ঠিক কখন** বেশি দেখা দেয় (স্টার্টের সময়, চলন্ত অবস্থায়, নাকি জ্যামে) এবং কোনো **শব্দ, গন্ধ বা ওয়ার্নিং লাইট** আছে কি না বলবেন?'
          : 'আরও ভালোভাবে সাহায্য করতে বলুন — আপনার গাড়ি বা বাইকে **ঠিক কী লক্ষণ** দেখা যাচ্ছে (যেমন ব্রেক, স্টার্ট, ওভারহিটিং, শব্দ, AC, গিয়ার), নাকি কোনো নির্দিষ্ট **স্পেয়ার পার্টস** খুঁজছেন?'),
    textEn: alreadyHasContext
      ? "I can't be certain without a bit more detail (and never pretend to have inspected the car physically). When exactly does this happen — at startup, while driving, in traffic, or when braking — and are there any warning lights or noises?"
      : 'To give you practical guidance rather than guessing, tell me the specific symptom you notice (e.g., braking, starting, overheating, unusual noise, power loss, AC, or gear shifting), or the part you need.',
    quickReplies: detectedLang === 'en'
      ? ['Brakes are not working properly', 'Engine starts then stops', 'Car is overheating']
      : ['গাড়ির ব্রেক কাজ করছে না।', 'গাড়ি স্টার্ট হয়ে বন্ধ হয়ে যাচ্ছে।', 'গাড়ি গরম হয়ে যাচ্ছে।'],
    recommendedProducts: [],
    suggestedActions: [
      { label: isBangla ? 'গ্যারেজ খুঁজুন' : 'Browse Garages', to: '/garages' },
      { label: isBangla ? 'সব পার্টস দেখুন' : 'Browse Marketplace', to: '/marketplace' },
    ],
    time: timestamp,
  };
}

export async function lookupCompatibility({ partId, brand, model }) {
  const clauses = ['pc.is_verified = 1'];
  const params = [];
  if (partId) {
    clauses.push('pc.product_id = ?');
    params.push(partId);
  }
  if (brand) {
    clauses.push('LOWER(pc.brand_name) LIKE ?');
    params.push(`%${brand.toLowerCase()}%`);
  }
  if (model) {
    clauses.push('LOWER(pc.model_name) LIKE ?');
    params.push(`%${model.toLowerCase()}%`);
  }

  const [rows] = await pool.query(
    `SELECT pc.id, pc.product_id AS productId, p.name AS productName, p.part_number AS partNumber,
            pc.brand_name AS brand, pc.model_name AS model, pc.year_from AS yearFrom, pc.year_to AS yearTo,
            pc.fitment_notes AS fitmentNotes, pc.is_verified AS verified
     FROM product_compatibility pc
     INNER JOIN products p ON p.id = pc.product_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY pc.id ASC
     LIMIT 30`,
    params
  );

  return rows.map((r) => ({ ...r, verified: Boolean(r.verified) }));
}

export async function handleVisionIdentify({ file, notes = '', language = 'bn' }) {
  const uploaded = await processUploadedPartImage(file);
  const capabilities = getAiProviderCapabilities();

  // If the user attached vehicle/part notes alongside the photo, run verified MySQL search on those notes
  let matchedByNotes = [];
  if (notes && notes.trim().length >= 3) {
    const slots = extractSlotsFromText(notes, EMPTY_INQUIRY);
    if (slots.brand || slots.partName || slots.partNumber) {
      matchedByNotes = await searchDatabaseParts(slots);
    }
  }

  return {
    isDemo: !capabilities.visionConfigured,
    isVisionLive: capabilities.visionConfigured,
    visionProvider: capabilities.visionProvider,
    upload: uploaded,
    outcomeState: matchedByNotes.length > 0 ? 'success' : 'speaking',
    textBn: matchedByNotes.length > 0
      ? `ছবিটি আপলোড হয়েছে এবং আপনার নোট অনুযায়ী MySQL ডাটাবেজে **${matchedByNotes.length}টি** সম্ভাব্য পার্টস পাওয়া গেছে। (নোট: স্বয়ংক্রিয় ML ভিশন মডেল যুক্ত করতে ${capabilities.setupDoc})`
      : 'ছবিটি সার্ভারে নিরাপদে আপলোড হয়েছে। লাইভ কম্পিউটার ভিশন API কী যুক্ত করার আগে ছবি থেকে সরাসরি পার্ট শনাক্ত করা হয় না—অনুগ্রহ করে গাড়ির মডেল বা পার্ট নম্বর লিখুন বা Rare Parts Request পাঠান।',
    textEn: matchedByNotes.length > 0
      ? `Photo uploaded securely. Based on your notes, ${matchedByNotes.length} verified listing(s) matched in our MySQL catalog. (Automated visual recognition requires ${capabilities.visionProvider}.)`
      : 'Photo uploaded securely to backend storage. Automated ML vision recognition awaits a server-side vision API key — please include your vehicle model or OEM part number, or use Rare Parts Request.',
    recommendedProducts: matchedByNotes.map((p) => ({
      ...p,
      aiFitmentNote: `Matched from photo notes (${p.brandName || p.brand} ${p.model})`,
    })),
    suggestedActions: [
      { label: language === 'bn' ? 'বিরল পার্টস রিকোয়েস্ট পাঠান' : 'Submit Photo to Rare Parts Network', to: '/rare-parts-request' },
    ],
  };
}
