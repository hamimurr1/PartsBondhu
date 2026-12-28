import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { pool } from '../src/config/db.js';
import { runSeeds } from '../database/seeds/seed.js';

let server;
let baseUrl;

test.before(async () => {
  await runSeeds();
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('1. Health endpoint confirms XAMPP MySQL database connectivity', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.database, env.db.database);
});

test('2. Auth registration, login, /me, logout & RBAC work cleanly without leaking password hashes', async () => {
  const uniqueEmail = `test_${Date.now()}@partsbondhu.com`;
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Garage Buyer',
      email: uniqueEmail,
      password: 'password123',
      phone: `+88017${String(Date.now()).slice(-8)}`,
      role: 'customer',
      location: 'Dhaka',
    }),
  });
  assert.equal(regRes.status, 201);
  const regBody = await regRes.json();
  assert.ok(regBody.data.token);
  assert.equal(regBody.data.user.email, uniqueEmail);
  assert.equal('password_hash' in regBody.data.user, false);

  // Access /me with customer JWT
  const meRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${regBody.data.token}` },
  });
  assert.equal(meRes.status, 200);
  const meBody = await meRes.json();
  assert.equal(meBody.data.user.role, 'customer');

  // Unauthenticated /me blocked (401)
  const unauthRes = await fetch(`${baseUrl}/auth/me`);
  assert.equal(unauthRes.status, 401);

  // RBAC: customer blocked from merchant & admin portals (403)
  const custMerchRes = await fetch(`${baseUrl}/auth/portal/merchant`, {
    headers: { Authorization: `Bearer ${regBody.data.token}` },
  });
  assert.equal(custMerchRes.status, 403);

  const custAdminRes = await fetch(`${baseUrl}/auth/portal/admin`, {
    headers: { Authorization: `Bearer ${regBody.data.token}` },
  });
  assert.equal(custAdminRes.status, 403);

  // Login as seeded merchant -> allowed on merchant portal, blocked on admin portal
  const merchLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'rafiqul@bhaibhaimotors.com', password: 'password123' }),
  });
  assert.equal(merchLogin.status, 200);
  const merchToken = (await merchLogin.json()).data.token;

  const merchOk = await fetch(`${baseUrl}/auth/portal/merchant`, {
    headers: { Authorization: `Bearer ${merchToken}` },
  });
  assert.equal(merchOk.status, 200);

  const merchDenied = await fetch(`${baseUrl}/auth/portal/admin`, {
    headers: { Authorization: `Bearer ${merchToken}` },
  });
  assert.equal(merchDenied.status, 403);

  // Wrong password rejected cleanly
  const badLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@partsbondhu.com', password: 'wrongpassword' }),
  });
  assert.equal(badLogin.status, 401);

  // Logout endpoint
  const outRes = await fetch(`${baseUrl}/auth/logout`, { method: 'POST' });
  assert.equal(outRes.status, 200);
});

test('3. Core product APIs support OEM search, brand/condition/price filters, pagination & taxonomies', async () => {
  // OEM Part Number lookup
  const oemRes = await fetch(`${baseUrl}/products?partNumber=2FB-W0046-00`);
  assert.equal(oemRes.status, 200);
  const oemBody = await oemRes.json();
  assert.equal(oemBody.data.length, 1);
  assert.equal(oemBody.data[0].id, 'pb-001');

  // Condition & sorting
  const usedRes = await fetch(`${baseUrl}/products?condition=used&sort=price-asc&page=1&limit=4`);
  const usedBody = await usedRes.json();
  assert.ok(usedBody.data.length >= 1);
  assert.ok(usedBody.data.every((p) => p.condition === 'used'));
  assert.equal(usedBody.meta.page, 1);
  assert.equal(usedBody.meta.limit, 4);

  // Single product & 404
  const oneRes = await fetch(`${baseUrl}/products/pb-001`);
  assert.equal(oneRes.status, 200);
  const oneBody = await oneRes.json();
  assert.equal(oneBody.data.partNumber, '2FB-W0046-00');

  const missRes = await fetch(`${baseUrl}/products/non-existent-id`);
  assert.equal(missRes.status, 404);

  // Taxonomies & Inventory
  for (const ep of ['categories', 'machines', 'brands?machineType=motorcycles', 'models?brand=yamaha', 'inventory']) {
    const r = await fetch(`${baseUrl}/${ep}`);
    assert.equal(r.status, 200, `Expected 200 for /${ep}`);
    const j = await r.json();
    assert.ok(Array.isArray(j.data) && j.data.length > 0, `Expected non-empty array for /${ep}`);
  }
});

test('4. AI chat, DB parts search, compatibility lookup & image upload endpoint', async () => {
  // AI Multi-turn DB chat
  const t1 = await fetch(`${baseUrl}/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Yamaha FZ er brake pad lagbe.', language: 'bn' }),
  });
  const j1 = await t1.json();
  assert.equal(j1.data.recommendedProducts.length, 0);

  const t2 = await fetch(`${baseUrl}/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: '2022 model new',
      inquiryState: j1.data.updatedInquiry,
      language: 'bn',
    }),
  });
  const j2 = await t2.json();
  assert.equal(j2.data.outcomeState, 'success');
  assert.equal(j2.data.source, 'mysql-database');
  assert.ok(j2.data.recommendedProducts.some((p) => p.partNumber === '2FB-W0046-00'));

  // Compatibility lookup
  const compatRes = await fetch(`${baseUrl}/ai/compatibility?brand=Yamaha&model=FZ`);
  const compatBody = await compatRes.json();
  assert.ok(compatBody.data.length >= 1);
  assert.equal(compatBody.data[0].verified, true);

  // Image upload persistence (honest Phase 1 message)
  const fd = new FormData();
  fd.append('image', new Blob(['fake-jpeg-header'], { type: 'image/jpeg' }), 'brake.jpg');
  fd.append('language', 'bn');
  const visRes = await fetch(`${baseUrl}/ai/vision-identify`, { method: 'POST', body: fd });
  assert.equal(visRes.status, 200);
  const visBody = await visRes.json();
  assert.equal(visBody.data.isVisionLive, false);
  assert.ok(visBody.data.upload.url.startsWith('/uploads/'));
});

test('5. Bangla (bn-BD-PradeepNeural) & English (en-IN-PrabhatNeural) male TTS output verification', async () => {
  const voicesRes = await fetch(`${baseUrl}/ai/tts/voices`);
  assert.equal(voicesRes.status, 200);
  const voicesBody = await voicesRes.json();
  assert.equal(voicesBody.data.bangla.voiceId, 'bn-BD-PradeepNeural');
  assert.equal(voicesBody.data.bangla.gender, 'Male');
  assert.equal(voicesBody.data.english.voiceId, 'en-IN-PrabhatNeural');
  assert.equal(voicesBody.data.english.gender, 'Male');

  // Bangla MP3 synthesis
  const bnTts = await fetch(`${baseUrl}/ai/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'আসসালামু আলাইকুম! আমি মেকু, আপনার পার্টসবন্ধু মেকানিক।',
      lang: 'bn-BD',
    }),
  });
  assert.equal(bnTts.status, 200);
  assert.equal(bnTts.headers.get('content-type'), 'audio/mpeg');
  assert.equal(bnTts.headers.get('x-voice-id'), 'bn-BD-PradeepNeural');
  assert.equal(bnTts.headers.get('x-voice-gender'), 'Male');
  const bnAudio = Buffer.from(await bnTts.arrayBuffer());
  assert.ok(bnAudio.length > 5000, `Expected valid Bangla MP3 audio >5KB, got ${bnAudio.length}`);

  // English MP3 synthesis
  const enTts = await fetch(`${baseUrl}/ai/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Hello! I am Meku, your PartsBondhu automotive mechanic.',
      lang: 'en',
    }),
  });
  assert.equal(enTts.status, 200);
  assert.equal(enTts.headers.get('x-voice-id'), 'en-IN-PrabhatNeural');
  assert.equal(enTts.headers.get('x-voice-gender'), 'Male');
  const enAudio = Buffer.from(await enTts.arrayBuffer());
  assert.ok(enAudio.length > 5000, `Expected valid English MP3 audio >5KB, got ${enAudio.length}`);
});
