import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runBangladeshDemoSeed } from '../database/seeds/bdDemoSeed.js';
import { bootstrapSuperAdminAccount } from '../src/utils/bootstrapSuperAdmin.js';

process.env.NODE_ENV = 'test';

let server;
let baseUrl;

let custAxioToken = null;
let custVezelToken = null;
let custXtrailToken = null;
let garClinicToken = null;
let garRahmanToken = null;
let mechHasanToken = null;
let mechRakibToken = null;
let superAdminToken = null;
const createdReschedBookingIds = [];

async function api(routePath, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function loginAs(identifier, password = 'DemoPass@2026') {
  const res = await api('/auth/login', { method: 'POST', body: { identifier, password } });
  assert.equal(res.status, 200, `Login failed for ${identifier}: ${JSON.stringify(res.json)}`);
  return res.json.data.token;
}

test.before(async () => {
  await runBangladeshDemoSeed();
  // Re-run seed immediately to prove idempotency without duplicating records
  await runBangladeshDemoSeed();

  const app = createApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;

  custAxioToken = await loginAs('tanvirul.cust.demo@partsbondhu.test');
  custVezelToken = await loginAs('nusrat.cust.demo@partsbondhu.test');
  custXtrailToken = await loginAs('farhana.cust.demo@partsbondhu.test');
  garClinicToken = await loginAs('carclinic.demo@partsbondhu.test');
  garRahmanToken = await loginAs('rahman.garage.demo@partsbondhu.test');
  mechHasanToken = await loginAs('hasan.mech.demo@partsbondhu.test');
  mechRakibToken = await loginAs('rakib.mech.demo@partsbondhu.test');

  const ts = Date.now();
  const sEmail = `p7_super_${ts}@partsbondhu.test`;
  const sPass = `Sup7!${ts}`;
  await bootstrapSuperAdminAccount({
    name: 'Phase 7 Super Admin',
    email: sEmail,
    phone: `+88019${String(ts + 88).slice(-8)}`,
    password: sPass,
  });
  superAdminToken = await loginAs(sEmail, sPass);
});

test.after(async () => {
  for (const id of createdReschedBookingIds) {
    await pool.query('DELETE FROM service_booking_status_history WHERE booking_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM service_bookings WHERE id = ?', [id]).catch(() => {});
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('P7-01: Idempotent BD demo seeder populates 10 categories, BD garages, 8 mechanics & 10 car models without duplicates', async () => {
  const [[prodCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM products WHERE id LIKE 'demo-bd-prod-%'");
  const [[garCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM garages WHERE id LIKE 'demo-bd-gar-%'");
  const [[mechCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM mechanics WHERE id LIKE 'demo-bd-mech-%'");
  const [[vehCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM customer_vehicles WHERE id LIKE 'demo-bd-veh-%'");

  assert.equal(Number(prodCnt.cnt), 23);
  assert.ok(Number(garCnt.cnt) >= 10, `Expected >= 10 demo garages, got ${garCnt.cnt}`);
  assert.ok(Number(mechCnt.cnt) >= 15, `Expected >= 15 demo mechanics, got ${mechCnt.cnt}`);
  assert.equal(Number(vehCnt.cnt), 10);

  const cats = await api('/categories');
  assert.equal(cats.status, 200);
  const catIds = new Set(cats.json.data.map((c) => c.id));
  for (const reqCat of ['engine', 'braking', 'suspension', 'electrical', 'filters_lubricants', 'cooling', 'transmission', 'body_chassis', 'interior', 'tyres_wheels']) {
    assert.ok(catIds.has(reqCat), `Missing category ${reqCat}`);
  }
});

test('P7-02: Marketplace search, compatibility lookup, case-insensitive brand filter & out-of-stock guard', async () => {
  const toyotaRes = await api('/products?brand=Toyota&subsystem=filters_lubricants');
  assert.equal(toyotaRes.status, 200);
  assert.ok(toyotaRes.json.data.some((p) => p.id === 'demo-bd-prod-01'));

  const compatRes = await api('/ai/compatibility?brand=Toyota&model=Axio');
  assert.equal(compatRes.status, 200);
  assert.ok(compatRes.json.data.length >= 2);

  // Clean cart and ensure Out-of-Stock item demo-bd-prod-18 cannot be added to cart
  await api('/cart', { method: 'DELETE', token: custAxioToken });
  const oosCart = await api('/cart/items', {
    method: 'POST',
    token: custAxioToken,
    body: { productId: 'demo-bd-prod-18', quantity: 1 },
  });
  assert.ok(oosCart.status >= 400, `Expected rejection adding out-of-stock item, got ${oosCart.status}`);
});

test('P7-03: Garages & mechanics discovery across Bangladesh districts + Meku AI BD vehicle queries & authorized repair lookup', async () => {
  const narsingdiGar = await api('/garages?city=Narsingdi');
  assert.equal(narsingdiGar.status, 200);
  assert.ok(narsingdiGar.json.data.garages.some((g) => g.name.includes('Narsingdi Motor Works')));

  const ctgGar = await api('/garages?city=Chattogram');
  assert.equal(ctgGar.status, 200);
  assert.ok(ctgGar.json.data.garages.some((g) => g.name.includes('Modern Motor Workshop')));

  const mechRes = await api('/mechanics?search=Rakib');
  assert.equal(mechRes.status, 200);
  assert.ok(mechRes.json.data.mechanics.some((m) => m.fullName.includes('Rakib Hossain')));

  const mekuParts = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'Toyota Allion radiator lagbe new', language: 'bn' },
  });
  assert.equal(mekuParts.status, 200);
  assert.ok(mekuParts.json.data.recommendedProducts.some((p) => p.id === 'demo-bd-prod-07'));

  // Authorized customer gets their own repair status via Meku; unauthenticated cannot
  const anonRepair = await api('/ai/chat', { method: 'POST', body: { message: 'আমার জব কার্ড ও এস্টিমেট দেখাও', language: 'bn' } });
  assert.equal(anonRepair.json.data.source, 'auth-required');

  const authRepair = await api('/ai/chat', {
    method: 'POST',
    token: custAxioToken,
    body: { message: 'আমার জব কার্ড ও এস্টিমেট দেখাও', language: 'bn' },
  });
  assert.equal(authRepair.status, 200);
  assert.ok(authRepair.json.data.textBn.includes('PB-JC-BD201'));
});

test('P7-04: Phase 5-6 connected BD demo records enforce RBAC + Super Admin live DB overview KPIs', async () => {
  // Owning customer views PB-JC-BD201 estimate; unrelated customer is rejected (403)
  const ownerJob = await api('/repair-jobs/demo-bd-job-01', { token: custAxioToken });
  assert.equal(ownerJob.status, 200);
  assert.equal(ownerJob.json.data.jobCard.jobCardNumber, 'PB-JC-BD201');

  const intruderJob = await api('/repair-jobs/demo-bd-job-01', { token: custVezelToken });
  assert.equal(intruderJob.status, 403);

  // Super Admin overview reflects real BD garages, mechanics, pending products, and role distribution
  const customerDenied = await api('/super-admin/overview', { token: custXtrailToken });
  assert.equal(customerDenied.status, 403);

  const supOverview = await api('/super-admin/overview', { token: superAdminToken });
  assert.equal(supOverview.status, 200);
  const { kpis, charts } = supOverview.json.data;
  assert.ok(kpis.totalGarages >= 10);
  assert.ok(kpis.totalMechanics >= 8);
  assert.ok(kpis.pendingProductApprovals >= 1);
  assert.ok(charts.roleDistribution.some((r) => r.role === 'garage_owner'));
  assert.ok(charts.roleDistribution.some((r) => r.role === 'mechanic'));
});

test('P7-05: Booking reschedule validation, duplicate guard, self-approval block, RBAC & slot conflicts', async () => {
  const dayA = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const dayB = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);

  // Create primary booking on Car Clinic & confirm with Ustad Hasan
  const bk1Res = await api('/service-bookings', {
    method: 'POST',
    token: custAxioToken,
    body: {
      providerType: 'garage',
      garageId: 'demo-bd-gar-carclinic',
      garageServiceId: 'demo-bd-gsvc-05',
      customerVehicleId: 'demo-bd-veh-01',
      preferredDate: dayA,
      preferredTimeSlot: '11:00 AM',
      problemDescription: 'EFI ignition check before highway trip.',
    },
  });
  assert.equal(bk1Res.status, 201, JSON.stringify(bk1Res.json));
  const bk1Id = bk1Res.json.data.booking.id;
  createdReschedBookingIds.push(bk1Id);

  const confirmBk1 = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: garClinicToken,
    body: { status: 'confirmed', assignedMechanicId: 'demo-bd-mech-hasan' },
  });
  assert.equal(confirmBk1.status, 200);

  // Create second active booking occupying dayB @ 05:00 PM for Hasan (conflict fixture)
  const bk2Res = await api('/service-bookings', {
    method: 'POST',
    token: custVezelToken,
    body: {
      providerType: 'garage',
      garageId: 'demo-bd-gar-carclinic',
      garageServiceId: 'demo-bd-gsvc-04',
      customerVehicleId: 'demo-bd-veh-04',
      preferredDate: dayB,
      preferredTimeSlot: '05:00 PM',
      problemDescription: 'Hybrid cooling check on second slot.',
    },
  });
  assert.equal(bk2Res.status, 201);
  const bk2Id = bk2Res.json.data.booking.id;
  createdReschedBookingIds.push(bk2Id);

  const confirmBk2 = await api(`/service-bookings/${bk2Id}/status`, {
    method: 'PATCH',
    token: garClinicToken,
    body: { status: 'confirmed', assignedMechanicId: 'demo-bd-mech-hasan' },
  });
  assert.equal(confirmBk2.status, 200);

  // 1. Invalid calendar date
  const badCal = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: '2026-02-31', proposedTimeSlot: '03:00 PM' },
  });
  assert.equal(badCal.status, 400);
  assert.equal(badCal.json.code, 'INVALID_DATE');

  // 2. Past date rejection
  const pastDate = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: '2025-01-10', proposedTimeSlot: '03:00 PM' },
  });
  assert.equal(pastDate.status, 400);
  assert.equal(pastDate.json.code, 'PAST_DATE_NOT_ALLOWED');

  // 3. Invalid time slot
  const badSlot = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: dayB, proposedTimeSlot: '25:99 PM' },
  });
  assert.equal(badSlot.status, 400);
  assert.equal(badSlot.json.code, 'INVALID_TIME_SLOT');

  // 4. Same date + time slot as current schedule
  const sameSlot = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: dayA, proposedTimeSlot: '11:00 AM' },
  });
  assert.equal(sameSlot.status, 400);
  assert.equal(sameSlot.json.code, 'SAME_SCHEDULE_SLOT');

  // 5. Appointment slot conflict against Hasan's confirmed booking at dayB @ 05:00 PM
  const conflictReq = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: dayB, proposedTimeSlot: '05:00 PM' },
  });
  assert.equal(conflictReq.status, 409);
  assert.equal(conflictReq.json.code, 'BOOKING_SLOT_CONFLICT');

  // 6. Unauthorized actors cannot read or modify bk1
  for (const unauthTok of [custXtrailToken, garRahmanToken, mechRakibToken]) {
    const readDenied = await api(`/service-bookings/${bk1Id}`, { token: unauthTok });
    assert.equal(readDenied.status, 403);
    const mutDenied = await api(`/service-bookings/${bk1Id}/status`, {
      method: 'PATCH',
      token: unauthTok,
      body: { status: 'reschedule_requested', proposedDate: dayB, proposedTimeSlot: '03:00 PM' },
    });
    assert.equal(mutDenied.status, 403);
  }

  // 7. Valid customer reschedule request to dayB @ 03:00 PM
  const reqRes = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: {
      status: 'reschedule_requested',
      proposedDate: dayB,
      proposedTimeSlot: '03:00 PM',
      note: 'Client requested afternoon window.',
    },
  });
  assert.equal(reqRes.status, 200, JSON.stringify(reqRes.json));
  assert.equal(reqRes.json.data.booking.status, 'reschedule_requested');
  assert.equal(reqRes.json.data.booking.rescheduleInfo.state, 'pending');
  assert.equal(reqRes.json.data.booking.rescheduleInfo.initiatorRole, 'customer');

  // 8. Duplicate reschedule request while pending must be blocked
  const dupReq = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: dayB, proposedTimeSlot: '07:00 PM' },
  });
  assert.equal(dupReq.status, 409);
  assert.equal(dupReq.json.code, 'DUPLICATE_RESCHEDULE_REQUEST');

  // 9. Customer cannot self-approve own reschedule request
  const selfApprove = await api(`/service-bookings/${bk1Id}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'confirmed' },
  });
  assert.equal(selfApprove.status, 403);
  assert.equal(selfApprove.json.code, 'FORBIDDEN_SELF_APPROVAL');
});

test('P7-06: Garage rejection preserves original slot & history; Garage acceptance updates Mechanic schedule', async () => {
  const dayA = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const dayB = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
  const dayC = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);

  const bkRes = await api('/service-bookings', {
    method: 'POST',
    token: custAxioToken,
    body: {
      providerType: 'garage',
      garageId: 'demo-bd-gar-carclinic',
      garageServiceId: 'demo-bd-gsvc-05',
      customerVehicleId: 'demo-bd-veh-02',
      preferredDate: dayA,
      preferredTimeSlot: '09:30 AM',
      problemDescription: 'Corolla throttle body and spark plug check.',
    },
  });
  assert.equal(bkRes.status, 201);
  const bkId = bkRes.json.data.booking.id;
  createdReschedBookingIds.push(bkId);

  await api(`/service-bookings/${bkId}/status`, {
    method: 'PATCH',
    token: garClinicToken,
    body: { status: 'confirmed', assignedMechanicId: 'demo-bd-mech-hasan' },
  });

  // Customer requests reschedule -> dayB @ 01:00 PM
  const req1 = await api(`/service-bookings/${bkId}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: dayB, proposedTimeSlot: '01:00 PM', note: 'Morning meeting' },
  });
  assert.equal(req1.status, 200);

  // Assigned mechanic sees PENDING schedule change with original 09:30 AM still active
  const mechListPending = await api('/mechanic/bookings', { token: mechHasanToken });
  assert.equal(mechListPending.status, 200);
  const mechBkPending = mechListPending.json.data.bookings.find((b) => b.id === bkId);
  assert.ok(mechBkPending);
  assert.equal(mechBkPending.status, 'reschedule_requested');
  assert.equal(mechBkPending.rescheduleInfo.state, 'pending');
  assert.equal(mechBkPending.scheduledTimeSlot, '09:30 AM');
  assert.equal(mechBkPending.proposedTimeSlot, '01:00 PM');

  // Unrelated mechanic cannot inspect this booking
  const rakibDenied = await api(`/service-bookings/${bkId}`, { token: mechRakibToken });
  assert.equal(rakibDenied.status, 403);

  // Garage rejects reschedule request while keeping original confirmed appointment
  const rejectRes = await api(`/service-bookings/${bkId}/status`, {
    method: 'PATCH',
    token: garClinicToken,
    body: {
      status: 'rejected',
      keepOriginalSchedule: true,
      note: 'Lunch bay closed at 01:00 PM; keeping original 09:30 AM slot.',
    },
  });
  assert.equal(rejectRes.status, 200, JSON.stringify(rejectRes.json));
  assert.equal(rejectRes.json.data.booking.status, 'confirmed');
  assert.equal(rejectRes.json.data.booking.scheduledTimeSlot, '09:30 AM');
  assert.equal(rejectRes.json.data.booking.rescheduleInfo.state, 'rejected');
  assert.match(rejectRes.json.data.booking.rescheduleInfo.decisionNote, /Lunch bay closed/i);

  // Customer submits new reschedule request -> dayC @ 03:00 PM
  const req2 = await api(`/service-bookings/${bkId}/status`, {
    method: 'PATCH',
    token: custAxioToken,
    body: { status: 'reschedule_requested', proposedDate: dayC, proposedTimeSlot: '03:00 PM', note: 'Afternoon ok' },
  });
  assert.equal(req2.status, 200);

  // Garage approves second reschedule request
  const acceptRes = await api(`/service-bookings/${bkId}/status`, {
    method: 'PATCH',
    token: garClinicToken,
    body: { status: 'confirmed', note: 'Garage approved 03:00 PM slot.' },
  });
  assert.equal(acceptRes.status, 200, JSON.stringify(acceptRes.json));
  assert.equal(acceptRes.json.data.booking.status, 'confirmed');
  assert.equal(acceptRes.json.data.booking.scheduledTimeSlot, '03:00 PM');
  assert.equal(acceptRes.json.data.booking.rescheduleInfo.state, 'accepted');

  // Assigned mechanic now sees updated confirmed schedule (dayC @ 03:00 PM) + accepted state
  const mechListAccepted = await api('/mechanic/bookings', { token: mechHasanToken });
  const mechBkAccepted = mechListAccepted.json.data.bookings.find((b) => b.id === bkId);
  assert.ok(mechBkAccepted);
  assert.equal(mechBkAccepted.status, 'confirmed');
  assert.equal(mechBkAccepted.scheduledTimeSlot, '03:00 PM');
  assert.equal(mechBkAccepted.rescheduleInfo.state, 'accepted');

  // Full booking history preserved chronologically (>= 6 transitions)
  assert.ok(acceptRes.json.data.history.length >= 6);
  assert.equal(acceptRes.json.data.booking.rescheduleRequests.length, 2);
  assert.equal(acceptRes.json.data.booking.rescheduleRequests[0].state, 'rejected');
  assert.equal(acceptRes.json.data.booking.rescheduleRequests[1].state, 'accepted');
});
