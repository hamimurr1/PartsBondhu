import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runSeeds } from '../database/seeds/seed.js';
import { bootstrapSuperAdminAccount } from '../src/utils/bootstrapSuperAdmin.js';

let server;
let baseUrl;

const ts = Date.now();
let customerToken = null;
let customerUserId = null;
let garageOwnerToken = null;
let garageOwnerId = null;
let mechanicToken = null;
let mechanicUserId = null;
let adminToken = null;
let superAdminToken = null;

let createdGarageId = null;
let createdGarageServiceId = null;
let createdGarageDocId = null;
let createdMechanicId = null;
let createdMechanicSkillId = null;
let createdVehicleId = null;
let createdBookingId = null;
let invitedMembershipId = null;
let secondRegisteredMechEmail = `p5_invited_mech_${ts}@partsbondhu.com`;

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);
const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n', 'utf8');

async function api(routePath, { method = 'GET', token = null, body = null, formData = null } = {}) {
  const headers = {};
  if (body !== null && !formData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: formData || (body !== null ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = { rawText: text };
  }
  return { status: res.status, headers: res.headers, json };
}

async function loginAs(identifier, password = 'password123') {
  const { status, json } = await api('/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
  assert.equal(status, 200, `Login failed for ${identifier}: ${JSON.stringify(json)}`);
  return json.data.token;
}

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

  customerToken = await loginAs('tarek@partsbondhu.com');
  const meCust = await api('/auth/me', { token: customerToken });
  customerUserId = meCust.json.data.user.id;
  adminToken = await loginAs('admin@partsbondhu.com');

  const supEmail = `p5_super_${ts}@partsbondhu.com`;
  const supPass = `Sup5!${ts}`;
  await bootstrapSuperAdminAccount({
    name: 'Phase 5 Super Admin',
    email: supEmail,
    phone: `+88019${String(ts + 55).slice(-8)}`,
    password: supPass,
  });
  superAdminToken = await loginAs(supEmail, supPass);
});

test.after(async () => {
  // Remove Phase 5 test-only entities so seeded directory stays clean
  await pool.query("DELETE FROM garages WHERE id = ?", [createdGarageId]).catch(() => {});
  await pool.query("DELETE FROM customer_vehicles WHERE id = ?", [createdVehicleId]).catch(() => {});
  await pool.query("DELETE FROM service_bookings WHERE id = ?", [createdBookingId]).catch(() => {});
  await pool.query("DELETE FROM users WHERE email LIKE 'p5_%'").catch(() => {});
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('P5-01: Garage owner & Mechanic public registration never auto-verifies provider status', async () => {
  const garReg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Nabil Garage Owner',
      email: `p5_garage_${ts}@partsbondhu.com`,
      phone: `+88017${String(ts + 11).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'garage_owner',
      shopName: `Phase5 Auto Lab ${ts}`,
      location: 'Uttara, Dhaka',
    },
  });
  assert.equal(garReg.status, 201, JSON.stringify(garReg.json));
  assert.equal(garReg.json.data.user.role, 'garage_owner');
  assert.equal(garReg.json.data.user.isVerified, false);
  garageOwnerToken = garReg.json.data.token;
  garageOwnerId = garReg.json.data.user.id;

  const mechReg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Rashed Tech Mechanic',
      email: `p5_mech_${ts}@partsbondhu.com`,
      phone: `+88018${String(ts + 12).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'mechanic',
      location: 'Uttara, Dhaka',
    },
  });
  assert.equal(mechReg.status, 201, JSON.stringify(mechReg.json));
  assert.equal(mechReg.json.data.user.role, 'mechanic');
  assert.equal(mechReg.json.data.user.isVerified, false);
  mechanicToken = mechReg.json.data.token;
  mechanicUserId = mechReg.json.data.user.id;
});

test('P5-02: RBAC prevents cross-role unauthorized access on garage & mechanic workspace APIs', async () => {
  // Customer blocked from /garage/* & /mechanic/*
  assert.equal((await api('/garage/profile', { token: customerToken })).status, 403);
  assert.equal((await api('/mechanic/profile', { token: customerToken })).status, 403);
  // Garage owner blocked from /mechanic/* & /admin/*
  assert.equal((await api('/mechanic/profile', { token: garageOwnerToken })).status, 403);
  assert.equal((await api('/admin/providers', { token: garageOwnerToken })).status, 403);
  // Mechanic blocked from /garage/* & /super-admin/*
  assert.equal((await api('/garage/profile', { token: mechanicToken })).status, 403);
  assert.equal((await api('/super-admin/providers', { token: mechanicToken })).status, 403);
});

test('P5-03: Garage registration, media, services, private verification doc & unverified isolation', async () => {
  const saveGar = await api('/garage/profile', {
    method: 'POST',
    token: garageOwnerToken,
    body: {
      name: `Phase5 Auto Lab ${ts}`,
      description: 'Specialized hybrid diagnostics, EFI tuning, and disc brake rebuilds in Uttara.',
      contactPhone: `+88017${String(ts + 11).slice(-8)}`,
      address: 'Road 14, Sector 7, Uttara',
      city: 'Dhaka',
      area: 'Uttara',
      latitude: 23.8759,
      longitude: 90.3795,
      facilities: ['OBD-II Diagnostic Tool', '2-Post Lift'],
      supportedCategories: ['motorcycles', 'cars'],
      supportedBrands: ['Toyota', 'Yamaha', 'Honda'],
      submitForReview: false,
    },
  });
  assert.equal(saveGar.status, 201, JSON.stringify(saveGar.json));
  createdGarageId = saveGar.json.data.garage.id;
  // Newly registered garage_owner starts in 'pending' verification (visible in admin review queue, hidden publicly)
  assert.equal(saveGar.json.data.garage.verificationStatus, 'pending');
  assert.equal(saveGar.json.data.garage.isVerified, false);

  // Unverified garage MUST NOT appear publicly or be returned as verified
  const pubSearch = await api(`/garages?search=${encodeURIComponent(`Phase5 Auto Lab ${ts}`)}`);
  assert.equal(pubSearch.status, 200);
  assert.equal(pubSearch.json.data.garages.length, 0);
  const pubDetail = await api(`/garages/${createdGarageId}`);
  assert.equal(pubDetail.status, 404);

  // Upload garage logo & cover image
  const mediaFd = new FormData();
  mediaFd.append('logo', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'logo.png');
  const mediaRes = await api('/garage/media', { method: 'POST', token: garageOwnerToken, formData: mediaFd });
  assert.equal(mediaRes.status, 200);
  assert.ok(mediaRes.json.data.garage.logoUrl?.startsWith('/uploads/providers/'));

  // Add fixed & quotation services
  const svc1 = await api('/garage/services', {
    method: 'POST',
    token: garageOwnerToken,
    body: {
      serviceName: 'Hybrid Brake Actuator & Caliper Bleed',
      categoryId: 'svc-brake-clutch',
      machineCategoryId: 'cars',
      pricingType: 'fixed',
      price: 1850,
      estimatedDurationMins: 75,
    },
  });
  assert.equal(svc1.status, 201);
  createdGarageServiceId = svc1.json.data.services[0].id;

  const svc2 = await api('/garage/services', {
    method: 'POST',
    token: garageOwnerToken,
    body: {
      serviceName: 'Custom Collision & Frame Inspection',
      categoryId: 'svc-suspension',
      machineCategoryId: 'cars',
      pricingType: 'quotation',
    },
  });
  assert.equal(svc2.status, 201);

  // Upload private PDF trade license document (promotes draft -> pending)
  const docFd = new FormData();
  docFd.append('docType', 'trade_license');
  docFd.append('title', 'Uttara Trade License PDF');
  docFd.append('document', new Blob([VALID_PDF_BUFFER], { type: 'application/pdf' }), 'license.pdf');
  const docRes = await api('/garage/documents', { method: 'POST', token: garageOwnerToken, formData: docFd });
  assert.equal(docRes.status, 201, JSON.stringify(docRes.json));
  assert.equal(docRes.json.data.garage.verificationStatus, 'pending');
  createdGarageDocId = docRes.json.data.documents[0].id;

  // Private document access control: customer & unrelated mechanic blocked (403); owner & admin allowed (200)
  const custDocRes = await fetch(`${baseUrl}/service-network/documents/garage/${createdGarageDocId}`, {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert.equal(custDocRes.status, 403);

  const ownerDocRes = await fetch(`${baseUrl}/service-network/documents/garage/${createdGarageDocId}`, {
    headers: { Authorization: `Bearer ${garageOwnerToken}` },
  });
  assert.equal(ownerDocRes.status, 200);
});

test('P5-04: Mechanic profile, skills, availability schedule & private document workflow', async () => {
  const updProf = await api('/mechanic/profile', {
    method: 'POST',
    token: mechanicToken,
    body: {
      fullName: 'Rashed Tech Mechanic',
      headline: 'Uttara Hybrid & Motor EFI Specialist',
      bio: '8 years hands-on hybrid inverter and ABS calibration specialist.',
      experienceYears: 8,
      phone: `+88018${String(ts + 12).slice(-8)}`,
      city: 'Dhaka',
      area: 'Uttara',
      latitude: 23.8761,
      longitude: 90.3812,
      supportedCategories: ['cars', 'motorcycles'],
      supportedBrands: ['Toyota', 'Yamaha'],
      qualifications: ['BTEB Level-3 Automotive'],
      isIndependent: true,
      isAvailable: true,
      submitForReview: true,
    },
  });
  assert.equal(updProf.status, 201, JSON.stringify(updProf.json));
  createdMechanicId = updProf.json.data.mechanic.id;
  assert.equal(updProf.json.data.mechanic.verificationStatus, 'pending');

  const photoFd = new FormData();
  photoFd.append('photo', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'mech.png');
  const photoRes = await api('/mechanic/photo', { method: 'POST', token: mechanicToken, formData: photoFd });
  assert.equal(photoRes.status, 200);

  const skillRes = await api('/mechanic/skills', {
    method: 'POST',
    token: mechanicToken,
    body: {
      categoryId: 'svc-engine-diag',
      skillName: 'Hybrid Inverter & OBD Telemetry Reset',
      proficiencyLevel: 'master',
      yearsExperience: 6,
      pricingType: 'fixed',
      baseFee: 1400,
    },
  });
  assert.equal(skillRes.status, 201);
  createdMechanicSkillId = skillRes.json.data.skills[0].id;

  const availRes = await api('/mechanic/availability', {
    method: 'PUT',
    token: mechanicToken,
    body: {
      slots: [
        { dayOfWeek: 0, startTime: '09:00', endTime: '20:00', isAvailable: true },
        { dayOfWeek: 5, startTime: '15:00', endTime: '20:00', isAvailable: false },
      ],
    },
  });
  assert.equal(availRes.status, 200);
  assert.equal(availRes.json.data.availability.length, 2);
});

test('P5-05: Admin & Super Admin verify providers + review documents + send verification notification', async () => {
  const listAdmin = await api('/admin/providers?status=pending', { token: adminToken });
  assert.equal(listAdmin.status, 200);
  assert.ok(listAdmin.json.data.garages.some((g) => g.id === createdGarageId));

  // Admin approves garage
  const appGar = await api(`/admin/providers/garages/${createdGarageId}/verification`, {
    method: 'PATCH',
    token: adminToken,
    body: { verificationStatus: 'approved', notes: 'Trade license verified.' },
  });
  assert.equal(appGar.status, 200);
  assert.equal(appGar.json.data.isVerified, true);

  // Admin verifies uploaded document
  const docVerify = await api(`/admin/providers/documents/garage/${createdGarageDocId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'verified', reviewNotes: 'Valid 2026 license' },
  });
  assert.equal(docVerify.status, 200);

  // Super Admin approves mechanic
  const appMech = await api(`/super-admin/providers/mechanics/${createdMechanicId}/verification`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'approved', notes: 'BTEB credentials approved.' },
  });
  assert.equal(appMech.status, 200);

  // Notification delivered to garage owner
  const garNotifs = await api('/notifications', { token: garageOwnerToken });
  assert.equal(garNotifs.status, 200);
  assert.ok(garNotifs.json.data.notifications.some((n) => n.type === 'provider_verification'));
});

test('P5-06: Garage team invitation, mechanic acceptance & new mechanic onboarding workflow', async () => {
  // 1. Invite verified mechanic by email
  const invRes = await api('/garage/team/invite', {
    method: 'POST',
    token: garageOwnerToken,
    body: {
      mode: 'invite',
      identifier: `p5_mech_${ts}@partsbondhu.com`,
      roleTitle: 'Lead Hybrid Specialist',
      note: 'Join our Uttara diagnostic bay!',
    },
  });
  assert.equal(invRes.status, 201, JSON.stringify(invRes.json));
  invitedMembershipId = invRes.json.data.team[0].membershipId;
  assert.equal(invRes.json.data.team[0].status, 'invited');

  // 2. Mechanic accepts invitation
  const acceptRes = await api(`/mechanic/invitations/${invitedMembershipId}`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { decision: 'accept' },
  });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.json.data.invitations[0].status, 'active');

  // 3. Garage owner registers a new mechanic via authorized workflow
  const regInvite = await api('/garage/team/invite', {
    method: 'POST',
    token: garageOwnerToken,
    body: {
      mode: 'register',
      fullName: 'Junior Apprentice Bilal',
      email: secondRegisteredMechEmail,
      phone: `+88016${String(ts + 44).slice(-8)}`,
      password: 'TempPass@2026',
      roleTitle: 'Brake Apprentice',
    },
  });
  assert.equal(regInvite.status, 201, JSON.stringify(regInvite.json));
  assert.equal(regInvite.json.data.team.length, 2);
});

test('P5-07: Location-based & filtered discovery works for garages & mechanics with real data', async () => {
  const garGeo = await api('/garages?city=Dhaka&lat=23.875&lng=90.38&sort=distance&brand=Toyota');
  assert.equal(garGeo.status, 200);
  assert.ok(garGeo.json.data.garages.length >= 1);
  assert.equal(garGeo.json.data.garages[0].id, createdGarageId);
  assert.ok(typeof garGeo.json.data.garages[0].distanceKm === 'number');
  // Never exposes unreviewed ratings -> must be 0 with 0 reviews
  assert.equal(garGeo.json.data.garages[0].reviewsCount, 0);
  assert.equal(garGeo.json.data.garages[0].rating, 0);

  const mechSearch = await api(`/mechanics?specialty=svc-engine-diag&availableOnly=true&search=Rashed`);
  assert.equal(mechSearch.status, 200);
  assert.ok(mechSearch.json.data.mechanics.some((m) => m.id === createdMechanicId));
});

test('P5-08: Customer saved vehicles + booking creation, reschedule proposal, confirmation, conflict guard & review', async () => {
  // 1. Add customer saved vehicle
  const vehRes = await api('/vehicles', {
    method: 'POST',
    token: customerToken,
    body: {
      machineCategoryId: 'cars',
      brandName: 'Toyota',
      modelName: 'Corolla Fielder',
      vehicleYear: 2017,
      registrationNo: 'Dhaka Metro Ga-31-5501',
      fuelType: 'hybrid',
    },
  });
  assert.equal(vehRes.status, 201);
  createdVehicleId = vehRes.json.data.vehicles[0].id;

  const targetDate = '2026-12-28';
  const targetSlot = '11:00 AM';

  // 2. Customer creates booking with uploaded photo & saved vehicle
  const fd = new FormData();
  fd.append('providerType', 'garage');
  fd.append('garageId', createdGarageId);
  fd.append('garageServiceId', createdGarageServiceId);
  fd.append('customerVehicleId', createdVehicleId);
  fd.append('preferredDate', targetDate);
  fd.append('preferredTimeSlot', targetSlot);
  fd.append('serviceLocation', 'Uttara Sector 7');
  fd.append('problemDescription', 'ABS brake actuator warning light turns on during heavy braking.');
  fd.append('photos', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'dash.png');

  const bkRes = await api('/service-bookings', { method: 'POST', token: customerToken, formData: fd });
  assert.equal(bkRes.status, 201, JSON.stringify(bkRes.json));
  createdBookingId = bkRes.json.data.booking.id;
  assert.equal(bkRes.json.data.booking.status, 'pending');
  assert.equal(bkRes.json.data.booking.problemPhotos.length, 1);

  // Notification created for garage owner
  const garNotifs = await api('/notifications', { token: garageOwnerToken });
  assert.ok(garNotifs.json.data.notifications.some((n) => n.referenceId === createdBookingId));

  // 3. Garage owner proposes alternative slot + assigns mechanic -> status: reschedule_requested
  const reschedRes = await api(`/service-bookings/${createdBookingId}/status`, {
    method: 'PATCH',
    token: garageOwnerToken,
    body: {
      status: 'reschedule_requested',
      proposedDate: targetDate,
      proposedTimeSlot: '03:00 PM',
      assignedMechanicId: createdMechanicId,
      note: 'Morning bay full; Ustad Rashed available at 3:00 PM.',
    },
  });
  assert.equal(reschedRes.status, 200, JSON.stringify(reschedRes.json));
  assert.equal(reschedRes.json.data.booking.status, 'reschedule_requested');

  // 4. Customer confirms proposed slot -> status: confirmed on scheduledTimeSlot = 03:00 PM
  const custConfirm = await api(`/service-bookings/${createdBookingId}/status`, {
    method: 'PATCH',
    token: customerToken,
    body: { status: 'confirmed' },
  });
  assert.equal(custConfirm.status, 200);
  assert.equal(custConfirm.json.data.booking.status, 'confirmed');
  assert.equal(custConfirm.json.data.booking.scheduledTimeSlot, '03:00 PM');

  // 5. Conflicting direct mechanic booking at exact same confirmed date & slot (2026-12-28 03:00 PM) MUST be blocked (409)!
  const conflictFd = new FormData();
  conflictFd.append('providerType', 'mechanic');
  conflictFd.append('mechanicId', createdMechanicId);
  conflictFd.append('mechanicSkillId', createdMechanicSkillId);
  conflictFd.append('customerVehicleId', createdVehicleId);
  conflictFd.append('preferredDate', targetDate);
  conflictFd.append('preferredTimeSlot', '03:00 PM');
  conflictFd.append('problemDescription', 'Second concurrent booking on exact reserved time slot.');

  const conflictRes = await api('/service-bookings', { method: 'POST', token: customerToken, formData: conflictFd });
  assert.equal(conflictRes.status, 409, JSON.stringify(conflictRes.json));
  assert.equal(conflictRes.json.code, 'BOOKING_SLOT_CONFLICT');

  // 6. Invalid state transition (cannot jump confirmed -> completed directly) MUST fail cleanly
  const badTransition = await api(`/service-bookings/${createdBookingId}/status`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { status: 'completed' },
  });
  assert.equal(badTransition.status, 400);
  assert.equal(badTransition.json.code, 'INVALID_STATUS_TRANSITION');

  // 7. Assigned mechanic starts and completes service cleanly
  const startRes = await api(`/service-bookings/${createdBookingId}/status`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { status: 'in_progress', note: 'Diagnostic & bleed underway' },
  });
  assert.equal(startRes.status, 200);

  const compRes = await api(`/service-bookings/${createdBookingId}/status`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { status: 'completed', note: 'Actuator bled and road tested.' },
  });
  assert.equal(compRes.status, 200);
  assert.equal(compRes.json.data.booking.status, 'completed');

  // 8. Customer submits verified review -> updates garage & mechanic ratings from DB
  const revRes = await api(`/service-bookings/${createdBookingId}/review`, {
    method: 'POST',
    token: customerToken,
    body: { rating: 5, comment: 'Accurate diagnostics and transparent fee!' },
  });
  assert.equal(revRes.status, 201);

  const updatedGar = await api(`/garages/${createdGarageId}`);
  assert.equal(updatedGar.json.data.garage.reviewsCount, 1);
  assert.equal(updatedGar.json.data.garage.rating, 5);
});

test('P5-09: Meku AI grounds garage & mechanic queries in live verified database records only', async () => {
  const aiRes = await api('/ai/chat', {
    method: 'POST',
    body: {
      message: 'Uttara te Toyota hybrid er jonno verified garage ba mechanic lagbe',
      language: 'bn',
    },
  });
  assert.equal(aiRes.status, 200);
  assert.equal(aiRes.json.data.source, 'mysql-database');
  assert.ok(Array.isArray(aiRes.json.data.recommendedGarages));
  assert.ok(aiRes.json.data.recommendedGarages.some((g) => g.id === createdGarageId));
  assert.ok(Array.isArray(aiRes.json.data.recommendedMechanics));
  assert.ok(aiRes.json.data.recommendedMechanics.some((m) => m.id === createdMechanicId));
});
