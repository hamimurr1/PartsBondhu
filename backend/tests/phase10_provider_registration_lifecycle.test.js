import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runMigrations } from '../database/migrate.js';
import { createUserWithRole } from '../src/models/user.model.js';
import { bootstrapSuperAdminAccount } from '../src/utils/bootstrapSuperAdmin.js';

let server;
let baseUrl;
const ts = Date.now();

let superAdminToken = null;
let gar1Token = null;
let gar1UserId = null;
let gar1Id = null;
let gar2Id = null;
let mech1Token = null;
let mech1UserId = null;
let mech1Id = null;

async function api(routePath, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = { rawText: text };
  }
  return { status: res.status, json };
}

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
      resolve();
    });
  });

  // Create an isolated ephemeral super_admin so real admin1/admin2 accounts are never touched
  const supEmail = `p10_super_${ts}@partsbondhu.com`;
  const supPass = `Sup10!${ts}`;
  await bootstrapSuperAdminAccount({
    name: 'Phase 10 Ephemeral Super Admin',
    email: supEmail,
    phone: `+88019${String(ts + 71).slice(-8)}`,
    password: supPass,
  });
  const loginRes = await api('/auth/login', {
    method: 'POST',
    body: { identifier: supEmail, password: supPass },
  });
  assert.equal(loginRes.status, 200, JSON.stringify(loginRes.json));
  superAdminToken = loginRes.json.data.token;
});

test.after(async () => {
  if (gar1Id) await pool.query('DELETE FROM garages WHERE id = ?', [gar1Id]).catch(() => {});
  if (gar2Id) await pool.query('DELETE FROM garages WHERE id = ?', [gar2Id]).catch(() => {});
  if (mech1Id) await pool.query('DELETE FROM mechanics WHERE id = ?', [mech1Id]).catch(() => {});
  await pool.query("DELETE FROM users WHERE email LIKE 'p10_%'").catch(() => {});
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('P10-01: Garage registration creates pending profile with coordinates, hidden publicly until approved', async () => {
  const garageName = `P10 Mirpur Diagnostics ${ts}`;
  const reg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'P10 Garage Owner One',
      email: `p10_gar1_${ts}@partsbondhu.com`,
      phone: `+88017${String(ts + 101).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'garage_owner',
      shopName: garageName,
      location: 'Dhaka',
      address: 'Mirpur 10',
    },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.json));
  assert.equal(reg.json.data.user.role, 'garage_owner');
  assert.equal(reg.json.data.user.isVerified, false);
  assert.equal(reg.json.data.user.garageVerificationStatus, 'pending');
  gar1Token = reg.json.data.token;
  gar1UserId = reg.json.data.user.id;
  gar1Id = reg.json.data.user.garageId;
  assert.ok(gar1Id, 'Expected garages row ID on registration response');

  // Verify database row directly
  const [[row]] = await pool.query('SELECT * FROM garages WHERE id = ? LIMIT 1', [gar1Id]);
  assert.ok(row, 'Garage row must exist in MariaDB');
  assert.equal(row.owner_user_id, gar1UserId);
  assert.equal(row.verification_status, 'pending');
  assert.equal(Number(row.is_active), 1);
  assert.equal(row.city, 'Dhaka');
  assert.equal(row.service_area_id, 'area-mirpur');
  assert.ok(Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)));

  // Visible in owner dashboard as pending
  const ws = await api('/garage/profile', { token: gar1Token });
  assert.equal(ws.status, 200);
  assert.equal(ws.json.data.garage.id, gar1Id);
  assert.equal(ws.json.data.garage.verificationStatus, 'pending');

  // Visible in Super Admin pending verification queue
  const queue = await api('/super-admin/providers?status=pending', { token: superAdminToken });
  assert.equal(queue.status, 200);
  assert.ok(queue.json.data.garages.some((g) => g.id === gar1Id));

  // Hidden from public discovery
  const pubList = await api(`/garages?search=${encodeURIComponent(garageName)}`);
  assert.equal(pubList.status, 200);
  assert.equal(pubList.json.data.garages.length, 0);
  const pubDetail = await api(`/garages/${gar1Id}`);
  assert.equal(pubDetail.status, 404);
});

test('P10-02: Garage registration without shopName still creates pending profile and parses "Area, City"', async () => {
  const reg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'P10 Fallback Owner',
      email: `p10_gar2_${ts}@partsbondhu.com`,
      phone: `+88017${String(ts + 102).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'garage_owner',
      location: 'Uttara, Dhaka',
    },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.json));
  gar2Id = reg.json.data.user.garageId;
  assert.ok(gar2Id);

  const [[row]] = await pool.query('SELECT * FROM garages WHERE id = ? LIMIT 1', [gar2Id]);
  assert.equal(row.name, "P10 Fallback Owner's Auto Garage");
  assert.equal(row.verification_status, 'pending');
  assert.equal(row.city, 'Dhaka');
  assert.equal(row.area, 'Uttara');
  assert.equal(row.service_area_id, 'area-uttara');
});

test('P10-03: Garage approval, rejection (with notes), suspension, and re-approval lifecycle', async () => {
  const garageName = `P10 Mirpur Diagnostics ${ts}`;

  // 1. Approve -> publicly visible
  const appRes = await api(`/super-admin/providers/garages/${gar1Id}/verification`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'approved', notes: 'Approved for P10 test.' },
  });
  assert.equal(appRes.status, 200);
  assert.equal(appRes.json.data.isVerified, true);

  const pubAfterApprove = await api(`/garages?search=${encodeURIComponent(garageName)}`);
  assert.equal(pubAfterApprove.status, 200);
  assert.equal(pubAfterApprove.json.data.garages.length, 1);
  assert.equal(pubAfterApprove.json.data.garages[0].id, gar1Id);
  assert.equal(pubAfterApprove.json.data.garages[0].isVerified, true);
  assert.ok(typeof pubAfterApprove.json.data.garages[0].latitude === 'number');
  assert.equal((await api(`/garages/${gar1Id}`)).status, 200);

  // 2. Reject with reason -> hidden publicly, note visible to owner
  const rejNote = 'Trade license copy is blurry.';
  const rejRes = await api(`/super-admin/providers/garages/${gar1Id}/verification`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'rejected', notes: rejNote },
  });
  assert.equal(rejRes.status, 200);
  const wsRej = await api('/garage/profile', { token: gar1Token });
  assert.equal(wsRej.json.data.garage.verificationStatus, 'rejected');
  assert.equal(wsRej.json.data.garage.verificationNotes, rejNote);
  assert.equal((await api(`/garages?search=${encodeURIComponent(garageName)}`)).json.data.garages.length, 0);

  // 3. Suspend -> is_active = 0, users.is_verified = 0, hidden publicly
  const susRes = await api(`/super-admin/providers/garages/${gar1Id}/verification`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'suspended', notes: 'Temporary compliance hold.' },
  });
  assert.equal(susRes.status, 200);
  const [[garRowSus]] = await pool.query('SELECT is_active, verification_status FROM garages WHERE id = ?', [gar1Id]);
  assert.equal(garRowSus.verification_status, 'suspended');
  assert.equal(Number(garRowSus.is_active), 0);
  const [[usrRowSus]] = await pool.query('SELECT is_verified FROM users WHERE id = ?', [gar1UserId]);
  assert.equal(Number(usrRowSus.is_verified), 0);
  assert.equal((await api(`/garages?search=${encodeURIComponent(garageName)}`)).json.data.garages.length, 0);

  // 4. Re-approve via Super Admin DB Management CRM -> is_active restored to 1, users.is_verified = 1
  const dbApp = await api(`/super-admin/garages/${gar1Id}`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'approved', verificationNotes: 'Re-approved via CRM.' },
  });
  assert.equal(dbApp.status, 200, JSON.stringify(dbApp.json));
  const [[garRowRe]] = await pool.query('SELECT is_active, verification_status FROM garages WHERE id = ?', [gar1Id]);
  assert.equal(garRowRe.verification_status, 'approved');
  assert.equal(Number(garRowRe.is_active), 1);
  const [[usrRowRe]] = await pool.query('SELECT is_verified FROM users WHERE id = ?', [gar1UserId]);
  assert.equal(Number(usrRowRe.is_verified), 1);
  assert.equal((await api(`/garages?search=${encodeURIComponent(garageName)}`)).json.data.garages.length, 1);
});

test('P10-04: Mechanic registration -> pending queue -> approval -> rejection -> suspension -> CRM sync', async () => {
  const mechName = `P10 Chashara Mechanic ${ts}`;
  const reg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: mechName,
      email: `p10_mech1_${ts}@partsbondhu.com`,
      phone: `+88018${String(ts + 201).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'mechanic',
      location: 'Narayanganj',
      address: 'Chashara',
    },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.json));
  assert.equal(reg.json.data.user.role, 'mechanic');
  assert.equal(reg.json.data.user.isVerified, false);
  assert.equal(reg.json.data.user.mechanicVerificationStatus, 'pending');
  mech1Token = reg.json.data.token;
  mech1UserId = reg.json.data.user.id;
  mech1Id = reg.json.data.user.mechanicId;
  assert.ok(mech1Id, 'Expected mechanics row ID on registration response');

  // Verify MariaDB row directly
  const [[row]] = await pool.query('SELECT * FROM mechanics WHERE id = ? LIMIT 1', [mech1Id]);
  assert.ok(row);
  assert.equal(row.user_id, mech1UserId);
  assert.equal(row.verification_status, 'pending');
  assert.equal(Number(row.is_available), 1);
  assert.equal(row.city, 'Narayanganj');
  assert.equal(row.service_area_id, 'demo-bd-area-narayanganj');
  assert.ok(Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)));

  // Visible in owner dashboard & Super Admin pending queue, hidden publicly
  const ws = await api('/mechanic/profile', { token: mech1Token });
  assert.equal(ws.status, 200);
  assert.equal(ws.json.data.mechanic.verificationStatus, 'pending');

  const queue = await api('/super-admin/providers?status=pending', { token: superAdminToken });
  assert.ok(queue.json.data.mechanics.some((m) => m.id === mech1Id));
  assert.equal((await api(`/mechanics?search=${encodeURIComponent(mechName)}`)).json.data.mechanics.length, 0);
  assert.equal((await api(`/mechanics/${mech1Id}`)).status, 404);

  // Approve -> visible publicly
  const appRes = await api(`/super-admin/providers/mechanics/${mech1Id}/verification`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'approved', notes: 'BTEB verified.' },
  });
  assert.equal(appRes.status, 200);
  const pubAfter = await api(`/mechanics?search=${encodeURIComponent(mechName)}`);
  assert.equal(pubAfter.json.data.mechanics.length, 1);
  assert.equal(pubAfter.json.data.mechanics[0].id, mech1Id);
  assert.equal(pubAfter.json.data.mechanics[0].isVerified, true);
  assert.equal((await api(`/mechanics/${mech1Id}`)).status, 200);

  // Reject -> note visible in dashboard, hidden publicly
  const rejNote = 'Please upload clearer NID scan.';
  await api(`/super-admin/providers/mechanics/${mech1Id}/verification`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'rejected', notes: rejNote },
  });
  const wsRej = await api('/mechanic/profile', { token: mech1Token });
  assert.equal(wsRej.json.data.mechanic.verificationStatus, 'rejected');
  assert.equal(wsRej.json.data.mechanic.verificationNotes, rejNote);
  assert.equal((await api(`/mechanics?search=${encodeURIComponent(mechName)}`)).json.data.mechanics.length, 0);

  // Suspend via CRM -> is_available = 0, users.is_verified = 0, hidden publicly
  const susDb = await api(`/super-admin/mechanics/${mech1Id}`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { verificationStatus: 'suspended', verificationNotes: 'Suspended via CRM.' },
  });
  assert.equal(susDb.status, 200, JSON.stringify(susDb.json));
  const [[mSus]] = await pool.query('SELECT is_available, verification_status FROM mechanics WHERE id = ?', [mech1Id]);
  assert.equal(mSus.verification_status, 'suspended');
  assert.equal(Number(mSus.is_available), 0);
  const [[uSus]] = await pool.query('SELECT is_verified FROM users WHERE id = ?', [mech1UserId]);
  assert.equal(Number(uSus.is_verified), 0);
  assert.equal((await api(`/mechanics?search=${encodeURIComponent(mechName)}`)).json.data.mechanics.length, 0);
});

test('P10-05: Migrations preserve garage_owner/mechanic roles and failed registration rolls back cleanly', async () => {
  // 1. Re-running migrations must NEVER overwrite garage_owner/mechanic roles to ''
  await runMigrations();
  const [roles] = await pool.query('SELECT id, role FROM users WHERE id IN (?, ?)', [gar1UserId, mech1UserId]);
  const roleMap = new Map(roles.map((r) => [r.id, r.role]));
  assert.equal(roleMap.get(gar1UserId), 'garage_owner');
  assert.equal(roleMap.get(mech1UserId), 'mechanic');

  // Verify zero corrupted empty roles exist in users table
  const [[emptyRoleCnt]] = await pool.query("SELECT COUNT(*) AS c FROM users WHERE role = ''");
  assert.equal(Number(emptyRoleCnt.c), 0);

  // 2. Confirm zero orphan garage_owner or mechanic accounts exist without matching profile rows
  const [[orphanGar]] = await pool.query(
    "SELECT COUNT(*) AS c FROM users u LEFT JOIN garages g ON g.owner_user_id = u.id WHERE u.role = 'garage_owner' AND g.id IS NULL"
  );
  const [[orphanMech]] = await pool.query(
    "SELECT COUNT(*) AS c FROM users u LEFT JOIN mechanics m ON m.user_id = u.id WHERE u.role = 'mechanic' AND m.id IS NULL"
  );
  assert.equal(Number(orphanGar.c), 0);
  assert.equal(Number(orphanMech.c), 0);

  // 3. Deterministic transaction rollback check (duplicate PK inside transaction leaves zero stray rows)
  const rbEmail = `p10_rb2_${ts}@partsbondhu.com`;
  await assert.rejects(async () => {
    await createUserWithRole({
      id: gar1UserId,
      name: 'Rollback Duplicate',
      email: rbEmail,
      phone: `+88017${String(ts + 998).slice(-8)}`,
      passwordHash: 'hashed',
      role: 'garage_owner',
      location: 'Dhaka',
      address: 'Mirpur',
      shopName: 'Should Rollback',
    });
  });
  const [[rbUser]] = await pool.query('SELECT COUNT(*) AS c FROM users WHERE email = ?', [rbEmail]);
  assert.equal(Number(rbUser.c), 0);
  const [[rbGar]] = await pool.query("SELECT COUNT(*) AS c FROM garages WHERE name = 'Should Rollback'");
  assert.equal(Number(rbGar.c), 0);
});

test('P10-06: Public /garages API returns EVERY approved active garage and excludes all non-approved/inactive rows', async () => {
  const [eligibleRows] = await pool.query(
    "SELECT id FROM garages WHERE is_active = 1 AND verification_status = 'approved'"
  );
  const [ineligibleRows] = await pool.query(
    "SELECT id FROM garages WHERE is_active != 1 OR verification_status != 'approved'"
  );

  const pubRes = await api('/garages');
  assert.equal(pubRes.status, 200);
  const returnedIds = new Set(pubRes.json.data.garages.map((g) => g.id));

  assert.equal(
    returnedIds.size,
    eligibleRows.length,
    `Expected ${eligibleRows.length} approved active garages in public API, got ${returnedIds.size}`
  );
  for (const row of eligibleRows) {
    assert.ok(returnedIds.has(row.id), `Approved active garage ${row.id} is missing from GET /garages`);
  }
  for (const row of ineligibleRows) {
    assert.ok(!returnedIds.has(row.id), `Non-approved/inactive garage ${row.id} leaked into GET /garages`);
  }
});
