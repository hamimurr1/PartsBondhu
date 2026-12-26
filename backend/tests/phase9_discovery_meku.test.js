import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runBangladeshDemoSeed } from '../database/seeds/bdDemoSeed.js';
import { AUTOMOTIVE_TOPICS } from '../src/data/automotiveKnowledgeBase.js';

process.env.NODE_ENV = 'test';

let server;
let baseUrl;
let custToken = null;

async function api(routePath, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('audio/mpeg')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer: buf };
  }
  const json = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, json };
}

test.before(async () => {
  await runBangladeshDemoSeed();
  // Execute twice to prove strict idempotency
  await runBangladeshDemoSeed();

  const app = createApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const login = await api('/auth/login', {
    method: 'POST',
    body: { identifier: 'tanvirul.cust.demo@partsbondhu.test', password: 'DemoPass@2026' },
  });
  assert.equal(login.status, 200);
  custToken = login.json.data.token;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('P9-01: Discovery APIs return active verified garages (>=10) & mechanics (>=15) with DEMO flags, priceRange & associatedGarage', async () => {
  const garRes = await api('/garages');
  assert.equal(garRes.status, 200);
  const garages = garRes.json.data.garages;
  assert.ok(garages.length >= 10, `Expected >= 10 garages, got ${garages.length}`);

  const demoGarage = garages.find((g) => g.id === 'demo-bd-gar-gulistan');
  assert.ok(demoGarage, 'Expected Gulistan demo garage');
  assert.equal(demoGarage.isDemo, true);
  assert.ok(demoGarage.priceRange && demoGarage.priceRange.min > 0, 'Expected BDT priceRange on garage');
  assert.ok(Number.isFinite(demoGarage.latitude) && Number.isFinite(demoGarage.longitude));

  // Pending garage must NOT appear in public customer discovery
  assert.ok(!garages.some((g) => g.id === 'demo-bd-gar-cumilla'), 'Pending garage must stay hidden');

  const mechRes = await api('/mechanics');
  assert.equal(mechRes.status, 200);
  const mechanics = mechRes.json.data.mechanics;
  assert.ok(mechanics.length >= 15, `Expected >= 15 mechanics, got ${mechanics.length}`);

  const garageLinkedMech = mechanics.find((m) => m.id === 'demo-bd-mech-rakib');
  assert.ok(garageLinkedMech);
  assert.equal(garageLinkedMech.isDemo, true);
  assert.ok(garageLinkedMech.associatedGarage?.name, 'Expected associatedGarage name on mechanic card');

  const indepMech = mechanics.find((m) => m.id === 'demo-bd-mech-rubel');
  assert.ok(indepMech);
  assert.equal(indepMech.isIndependent, true);
  assert.equal(indepMech.associatedGarage, null);
  assert.equal(indepMech.isDemo, true);

  // Pending mechanic must NOT appear publicly
  assert.ok(!mechanics.some((m) => m.id === 'demo-bd-mech-mehedi'), 'Pending mechanic must stay hidden');
});

test('P9-02: All requested Bangladesh districts & Dhaka areas are represented without duplicates', async () => {
  const [[dupGar]] = await pool.query(
    'SELECT slug, COUNT(*) AS c FROM garages GROUP BY slug HAVING c > 1'
  );
  assert.equal(dupGar, undefined, 'No duplicate garage slugs allowed');

  const [[dupMech]] = await pool.query(
    'SELECT user_id, COUNT(*) AS c FROM mechanics GROUP BY user_id HAVING c > 1'
  );
  assert.equal(dupMech, undefined, 'No duplicate mechanic user_id rows allowed');

  const requiredAreas = [
    { area: 'Mirpur' },
    { area: 'Mohammadpur' },
    { area: 'Dhanmondi' },
    { area: 'Uttara' },
    { area: 'Jatrabari' },
    { area: 'Gulistan' },
    { city: 'Narsingdi' },
    { city: 'Gazipur' },
    { city: 'Narayanganj' },
    { city: 'Cumilla' },
  ];

  for (const q of requiredAreas) {
    const qs = new URLSearchParams(q).toString();
    const g = await api(`/garages?${qs}`);
    assert.equal(g.status, 200);
    assert.ok(g.json.data.garages.length >= 1, `Expected >= 1 approved garage for ${qs}`);
  }
});

test('P9-03: Discovery filters (serviceCategory, vehicleCategory, brand, availableOnly, GPS distance sort)', async () => {
  const brakeGar = await api('/garages?serviceCategory=svc-brake-clutch');
  assert.equal(brakeGar.status, 200);
  assert.ok(brakeGar.json.data.garages.length >= 3);

  const motoMech = await api('/mechanics?vehicleCategory=motorcycles');
  assert.equal(motoMech.status, 200);
  assert.ok(motoMech.json.data.mechanics.length >= 4);

  const geoGar = await api('/garages?lat=23.7259&lng=90.4119&sort=distance');
  assert.equal(geoGar.status, 200);
  const first = geoGar.json.data.garages[0];
  assert.ok(first.distanceKm !== null && first.distanceKm < 2, `Expected Gulistan nearest, got ${first.id} (${first.distanceKm} km)`);
});

test('P9-04: Meku automotive knowledge base covers all 7 categories with 8 structured troubleshooting sections', () => {
  const categories = new Set(AUTOMOTIVE_TOPICS.map((t) => t.category));
  for (const req of ['engine', 'electrical', 'brakes', 'transmission', 'suspension', 'cooling', 'motorcycle']) {
    assert.ok(categories.has(req), `Missing KB category: ${req}`);
  }
  assert.ok(AUTOMOTIVE_TOPICS.length >= 25, `Expected >= 25 topics, got ${AUTOMOTIVE_TOPICS.length}`);

  for (const t of AUTOMOTIVE_TOPICS) {
    assert.ok(t.meaningBn && t.meaningEn, `${t.id} missing meaning`);
    assert.ok(t.causesBn.length > 0 && t.causesEn.length > 0, `${t.id} missing causes`);
    assert.ok(t.questionsBn.length > 0 && t.questionsEn.length > 0, `${t.id} missing questions`);
    assert.ok(t.safeChecksBn.length > 0 && t.safeChecksEn.length > 0, `${t.id} missing safeChecks`);
    assert.ok(t.solutionsBn.length > 0 && t.solutionsEn.length > 0, `${t.id} missing solutions`);
    assert.ok(t.mechanicRequiredBn && t.mechanicRequiredEn, `${t.id} missing mechanicRequired`);
    assert.ok(t.possibleParts.length > 0, `${t.id} missing possibleParts`);
    assert.ok(t.safetyWarningsBn.length > 0 && t.safetyWarningsEn.length > 0, `${t.id} missing safetyWarnings`);
  }
});

test('P9-05: Meku scenarios A-D + follow-up narrowing + safety warnings + live marketplace grounding', async () => {
  // Scenario A: Car not starting + follow-up narrowing
  const scA = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'Amar gari start hocche na.', language: 'bn' },
  });
  assert.equal(scA.status, 200);
  assert.equal(scA.json.data.topicId, 'engine_not_starting');
  assert.match(scA.json.data.textBn, /ড্যাশবোর্ড/);
  assert.match(scA.json.data.textBn, /ক্লিক/);
  assert.ok(scA.json.data.spokenTextBn, 'Expected concise spokenTextBn for voice playback');
  assert.ok(scA.json.data.recommendedGarages.length >= 1, 'Expected live garage recommendation');

  // Follow-up remembers activeTopicId & narrows down
  const scAFollow = await api('/ai/chat', {
    method: 'POST',
    body: {
      message: 'Dashboard light on ache ar click sound hocche',
      inquiryState: scA.json.data.updatedInquiry,
      language: 'en',
    },
  });
  assert.equal(scAFollow.status, 200);
  assert.match(scAFollow.json.data.textEn, /starter/i);
  assert.equal(scAFollow.json.data.updatedInquiry.lastIntent, 'troubleshooting_followup');

  // Scenario B: Overheating in Bangla (must warn NEVER to open hot radiator cap!)
  const scB = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'গাড়ি গরম হয়ে যাচ্ছে।', language: 'bn' },
  });
  assert.equal(scB.status, 200);
  assert.equal(scB.json.data.topicId, 'engine_overheating');
  assert.equal(scB.json.data.severity, 'critical');
  assert.match(scB.json.data.textBn, /রেডিয়েটর ক্যাপ/);
  assert.match(scB.json.data.textEn, /NEVER open a hot radiator cap/i);

  // Scenario C: Motorcycle chain noise
  const scC = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'My bike is making noise near the chain.', language: 'en' },
  });
  assert.equal(scC.status, 200);
  assert.equal(scC.json.data.topicId, 'moto_chain_noise');
  assert.match(scC.json.data.textEn, /slack/i);
  assert.match(scC.json.data.textEn, /engine OFF/i);

  // Scenario D: Brake pad request without make/model/year must ask before suggesting products
  const scD = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'Amar car er jonno brake pad lagbe.', language: 'bn' },
  });
  assert.equal(scD.status, 200);
  assert.equal(scD.json.data.recommendedProducts.length, 0, 'Must not guess brake pad compatibility');
  assert.match(scD.json.data.textBn, /ব্র্যান্ড|মডেল|সাল/);

  // Authenticated customer saved vehicle context works cleanly
  const scAuth = await api('/ai/chat', {
    method: 'POST',
    token: custToken,
    body: { message: 'My car engine is misfiring', language: 'en' },
  });
  assert.equal(scAuth.status, 200);
  assert.equal(scAuth.json.data.topicId, 'engine_misfiring');
  assert.match(scAuth.json.data.textEn, /Toyota Axio/i);
});

test('P9-06: Meku voice TTS pipeline returns male bn-BD & en neural voice metadata and MP3 audio', async () => {
  const voices = await api('/ai/tts/voices');
  assert.equal(voices.status, 200);
  assert.equal(voices.json.data.bangla.voiceId, 'bn-BD-PradeepNeural');
  assert.equal(voices.json.data.bangla.gender, 'Male');
  assert.equal(voices.json.data.english.gender, 'Male');

  const caps = await api('/ai/capabilities');
  assert.equal(caps.status, 200);
  assert.equal(caps.json.data.troubleshootingEnabled, true);
  assert.ok(caps.json.data.knowledgeTopics >= 25);

  const bnTts = await api('/ai/tts', {
    method: 'POST',
    body: { text: 'গাড়ি গরম হলে নিরাপদে থামান।', lang: 'bn-BD' },
  });
  assert.equal(bnTts.status, 200);
  assert.equal(bnTts.headers.get('x-voice-id'), 'bn-BD-PradeepNeural');
  assert.ok(bnTts.buffer.length > 1000, 'Expected valid MP3 audio buffer for Bangla TTS');
});
