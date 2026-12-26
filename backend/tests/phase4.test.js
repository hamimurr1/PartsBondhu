import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runSeeds } from '../database/seeds/seed.js';
import { bootstrapSuperAdminAccount } from '../src/utils/bootstrapSuperAdmin.js';

process.env.NODE_ENV = 'test';

let server;
let baseUrl;
let originUrl;

const ts = Date.now();
const customerEmail = `p4_cust_${ts}@partsbondhu.com`;
const customerPhone = `+88017${String(ts).slice(-8)}`;
const superAdminEmail = `p4_super_${ts}@partsbondhu.com`;
const superAdminPhone = `+88019${String(ts).slice(-8)}`;
const superAdminPassword = `SupAdm!${ts}`;

let customerToken = null;
let customerUserId = null;
let customerAvatarUrl = null;
let noAvatarUserId = null;
let merchantToken = null;
let sellerToken = null;
let adminToken = null;
let superAdminToken = null;
let createdBackupId = null;
let safetyBackupFilename = null;
let createdBackupFilename = null;

// Minimal valid 1x1 PNG buffer (with authentic PNG signature + IHDR/IDAT/IEND structure)
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

// Minimal valid JPEG SOI + APP0 header buffer for magic-byte testing
const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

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
  return { status: res.status, headers: res.headers, json, rawText: text };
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
      originUrl = `http://127.0.0.1:${addr.port}`;
      baseUrl = `${originUrl}/api/v1`;
      resolve();
    });
  });

  merchantToken = await loginAs('rafiqul@bhaibhaimotors.com');
  sellerToken = await loginAs('shahed.spares@gmail.com');
  adminToken = await loginAs('admin@partsbondhu.com');
});

test.after(async () => {
  // Clean up test-only uploaded avatar & backup artifacts so workspace stays clean
  const cleanupLocal = async (relUrl) => {
    if (!relUrl || !relUrl.startsWith('/uploads/')) return;
    const p = path.resolve(process.cwd(), relUrl.replace(/^\//, ''));
    await fs.unlink(p).catch(() => {});
  };
  await cleanupLocal(customerAvatarUrl);
  for (const bkp of [createdBackupFilename, safetyBackupFilename]) {
    if (bkp) {
      await fs.unlink(path.resolve(process.cwd(), 'backups', path.basename(bkp))).catch(() => {});
    }
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('1. Registration rejects admin & super_admin role selection publicly (403 ROLE_REGISTRATION_FORBIDDEN)', async () => {
  for (const forbiddenRole of ['admin', 'super_admin']) {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Blocked Escalation',
        email: `blocked_${forbiddenRole}_${ts}@partsbondhu.com`,
        password: 'password123',
        confirmPassword: 'password123',
        role: forbiddenRole,
      },
    });
    assert.equal(res.status, 403);
    assert.equal(res.json.code, 'ROLE_REGISTRATION_FORBIDDEN');
  }
});

test('2. Registration rejects fake image disguised as .jpg (magic-byte check) & mismatched confirmPassword', async () => {
  const fdFake = new FormData();
  fdFake.append('name', 'Fake Image Tester');
  fdFake.append('email', `fakeimg_${ts}@partsbondhu.com`);
  fdFake.append('phone', `+88016${String(ts + 1).slice(-8)}`);
  fdFake.append('password', 'password123');
  fdFake.append('confirmPassword', 'password123');
  fdFake.append('role', 'customer');
  fdFake.append(
    'avatar',
    new Blob([Buffer.from('MZ<?php echo "evil"; ?>')], { type: 'image/jpeg' }),
    'malicious.jpg'
  );

  const fakeRes = await api('/auth/register', { method: 'POST', formData: fdFake });
  assert.equal(fakeRes.status, 400);
  assert.equal(fakeRes.json.code, 'INVALID_IMAGE_CONTENT');

  const mismatchRes = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Mismatch Tester',
      email: `mismatch_${ts}@partsbondhu.com`,
      password: 'password123',
      confirmPassword: 'differentPassword',
      role: 'customer',
    },
  });
  assert.equal(mismatchRes.status, 400);
  assert.equal(mismatchRes.json.code, 'PASSWORD_MISMATCH');
});

test('3. Registration rejects oversized avatar upload (> 2MB) cleanly', async () => {
  const tooLargeBuffer = Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(2.3 * 1024 * 1024, 0x41)]);
  const fd = new FormData();
  fd.append('name', 'Oversized Avatar User');
  fd.append('email', `oversize_${ts}@partsbondhu.com`);
  fd.append('password', 'password123');
  fd.append('confirmPassword', 'password123');
  fd.append('avatar', new Blob([tooLargeBuffer], { type: 'image/png' }), 'huge.png');

  const res = await api('/auth/register', { method: 'POST', formData: fd });
  assert.equal(res.status, 400);
});

test('4. Customer registration succeeds with valid PNG profile picture and unique non-user UUID filename', async () => {
  const fd = new FormData();
  fd.append('name', 'Kamrul Hasan');
  fd.append('email', customerEmail);
  fd.append('phone', customerPhone);
  fd.append('password', 'Password@2026');
  fd.append('confirmPassword', 'Password@2026');
  fd.append('location', 'Mirpur, Dhaka');
  fd.append('address', 'Road 4, Section 10, Mirpur');
  fd.append('role', 'customer');
  fd.append('avatar', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), '../../evil-original-name.png');

  const res = await api('/auth/register', { method: 'POST', formData: fd });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  assert.ok(res.json.data?.token);
  assert.equal(res.json.data?.user?.email, customerEmail);
  customerToken = res.json.data.token;
  customerUserId = res.json.data.user.id;
  customerAvatarUrl = res.json.data.user.avatar;
  assert.ok(customerAvatarUrl?.startsWith('/uploads/avatars/'));
  assert.ok(!customerAvatarUrl?.includes('evil-original-name'));
  assert.equal(res.json.data?.user?.password_hash, undefined);
});

test('5. Customer registration without image falls back cleanly with default avatar', async () => {
  const noImgEmail = `noavatar_${ts}@partsbondhu.com`;
  const noImgPhone = `+88015${String(ts + 9).slice(-8)}`;
  const res = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Farhana Akter',
      email: noImgEmail,
      phone: noImgPhone,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'customer',
      location: 'Sylhet',
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  assert.ok(res.json.data.user.avatar && !res.json.data.user.avatar.startsWith('/uploads/avatars/'));
  noAvatarUserId = res.json.data.user.id;
  assert.ok(noAvatarUserId);
});

test('6. Duplicate email & duplicate normalized phone registration return 409', async () => {
  const dupEmail = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Duplicate Email',
      email: customerEmail,
      phone: `+88018${String(ts + 33).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'customer',
    },
  });
  assert.equal(dupEmail.status, 409);

  const dupPhone = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Duplicate Phone',
      email: `unique_${ts}@partsbondhu.com`,
      phone: customerPhone,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'customer',
    },
  });
  assert.equal(dupPhone.status, 409);
  assert.equal(dupPhone.json.code, 'PHONE_EXISTS');
});

test('7. Login works with BOTH email and phone number + logout endpoint responds cleanly', async () => {
  const emailLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: customerEmail, password: 'Password@2026' },
  });
  assert.equal(emailLogin.status, 200);
  assert.equal(emailLogin.json.data.user.id, customerUserId);

  const phoneLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: customerPhone, password: 'Password@2026' },
  });
  assert.equal(phoneLogin.status, 200);
  assert.equal(phoneLogin.json.data.user.id, customerUserId);

  const meRes = await api('/auth/me', { token: phoneLogin.json.data.token });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json.data.user.email, customerEmail);

  const logoutRes = await api('/auth/logout', { method: 'POST', token: phoneLogin.json.data.token });
  assert.equal(logoutRes.status, 200);
  assert.equal(logoutRes.json.data.loggedOut, true);
});

test('8. Forgot password & single-use token reset + change password flow works end-to-end', async () => {
  const forgotRes = await api('/auth/forgot-password', {
    method: 'POST',
    body: { identifier: customerPhone },
  });
  assert.equal(forgotRes.status, 200);
  assert.ok(forgotRes.json.data?.devResetToken, 'Test mode should expose single-use reset token');
  const resetToken = forgotRes.json.data.devResetToken;

  const resetRes = await api('/auth/reset-password', {
    method: 'POST',
    body: {
      token: resetToken,
      newPassword: 'ResetPassword@1',
      confirmPassword: 'ResetPassword@1',
    },
  });
  assert.equal(resetRes.status, 200, JSON.stringify(resetRes.json));

  // Reusing same token must fail (single-use)
  const reuseRes = await api('/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, newPassword: 'AnotherPassword@2' },
  });
  assert.equal(reuseRes.status, 400);
  assert.equal(reuseRes.json.code, 'INVALID_RESET_TOKEN');

  // Login with new password succeeds
  const newToken = await loginAs(customerEmail, 'ResetPassword@1');
  customerToken = newToken;

  // Authenticated change-password back to strong password
  const changeRes = await api('/auth/change-password', {
    method: 'POST',
    token: customerToken,
    body: {
      currentPassword: 'ResetPassword@1',
      newPassword: 'FinalPassword@2026',
      confirmPassword: 'FinalPassword@2026',
    },
  });
  assert.equal(changeRes.status, 200);

  customerToken = await loginAs(customerPhone, 'FinalPassword@2026');
});

test('9. Profile management (GET/PATCH /profile & JPEG avatar replacement deleting old avatar)', async () => {
  const oldAvatar = customerAvatarUrl;
  const getProf = await api('/profile', { token: customerToken });
  assert.equal(getProf.status, 200);
  assert.equal(getProf.json.data.user.email, customerEmail);
  assert.equal(typeof getProf.json.data.summaries.ordersCount, 'number');

  const patchProf = await api('/profile', {
    method: 'PATCH',
    token: customerToken,
    body: {
      name: 'Kamrul Hasan Updated',
      location: 'Uttara, Dhaka',
      bio: 'Yamaha FZ rider looking for OEM brake and chain spares.',
      defaultVehicleBrand: 'Yamaha',
      defaultVehicleModel: 'FZ-S V3',
    },
  });
  assert.equal(patchProf.status, 200, JSON.stringify(patchProf.json));
  assert.equal(patchProf.json.data.user.name, 'Kamrul Hasan Updated');
  assert.equal(patchProf.json.data.user.location, 'Uttara, Dhaka');
  assert.equal(patchProf.json.data.profile.defaultVehicleModel, 'FZ-S V3');

  const fd = new FormData();
  fd.append('avatar', new Blob([VALID_JPEG_BUFFER], { type: 'image/jpeg' }), 'new-pic.jpg');
  const avatarRes = await api('/profile/avatar', { method: 'POST', token: customerToken, formData: fd });
  assert.equal(avatarRes.status, 200, JSON.stringify(avatarRes.json));
  const updatedAvatar = avatarRes.json.data.user.avatar;
  assert.ok(updatedAvatar.startsWith('/uploads/avatars/') && updatedAvatar !== oldAvatar);

  customerAvatarUrl = updatedAvatar;
  // Verify previous local avatar file was deleted safely
  const oldDiskPath = path.resolve(process.cwd(), oldAvatar.replace(/^\//, ''));
  const oldExists = await fs.stat(oldDiskPath).then(() => true).catch(() => false);
  assert.equal(oldExists, false, 'Old avatar file should be deleted when replaced');
});

test('10. Role-based access control blocks unauthorized roles from /admin & /super-admin', async () => {
  // Unauthenticated
  const anonRes = await api('/super-admin/overview');
  assert.equal(anonRes.status, 401);

  // Customer blocked from /admin and /super-admin
  const custAdmin = await api('/admin/overview', { token: customerToken });
  assert.equal(custAdmin.status, 403);
  const custSuper = await api('/super-admin/overview', { token: customerToken });
  assert.equal(custSuper.status, 403);

  // Merchant & Individual Seller blocked from /super-admin
  const merchSuper = await api('/super-admin/users', { token: merchantToken });
  assert.equal(merchSuper.status, 403);
  const sellerSuper = await api('/super-admin/database/health', { token: sellerToken });
  assert.equal(sellerSuper.status, 403);

  // Regular Admin allowed on /admin, strictly blocked from /super-admin
  const adminOk = await api('/admin/overview', { token: adminToken });
  assert.equal(adminOk.status, 200);
  const adminBlocked = await api('/super-admin/overview', { token: adminToken });
  assert.equal(adminBlocked.status, 403);
  const adminDbBlocked = await api('/super-admin/database/backups', { token: adminToken });
  assert.equal(adminDbBlocked.status, 403);
});

test('11. Owner-controlled Super Admin bootstrap creates super_admin & accesses overview + date filters', async () => {
  const bootstrapped = await bootstrapSuperAdminAccount({
    name: 'Root Commander',
    email: superAdminEmail,
    phone: superAdminPhone,
    password: superAdminPassword,
  });
  assert.equal(bootstrapped.role, 'super_admin');

  superAdminToken = await loginAs(superAdminEmail, superAdminPassword);

  for (const range of ['today', '7d', '30d', '90d', 'all']) {
    const res = await api(`/super-admin/overview?range=${range}`, { token: superAdminToken });
    assert.equal(res.status, 200, `Failed range=${range}: ${JSON.stringify(res.json)}`);
    assert.ok(res.json.data.kpis.totalUsers >= 5);
    assert.ok(typeof res.json.data.kpis.grossSales === 'number');
  }
});

test('12. Super Admin Global User Management lists, inspects, suspends & reactivates users cleanly', async () => {
  // List + search
  const listRes = await api(`/super-admin/users?search=${encodeURIComponent(customerEmail)}&page=1&limit=10`, {
    token: superAdminToken,
  });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.json.data.items.length, 1);
  assert.equal(listRes.json.data.items[0].password_hash, undefined);
  assert.equal(listRes.json.data.items[0].passwordHash, undefined);

  // Detail modal payload
  const detailRes = await api(`/super-admin/users/${customerUserId}`, { token: superAdminToken });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.json.data.user.id, customerUserId);

  // Suspend customer
  const suspRes = await api(`/super-admin/users/${customerUserId}/status`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { isActive: false, reason: 'Phase 4 test suspension check' },
  });
  assert.equal(suspRes.status, 200);
  assert.equal(suspRes.json.data.user.isActive, false);

  // Existing JWT must immediately fail against authenticate middleware
  const blockedJwt = await api('/profile', { token: customerToken });
  assert.equal(blockedJwt.status, 403);

  // Login attempt must fail while suspended
  const blockedLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: customerEmail, password: 'FinalPassword@2026' },
  });
  assert.equal(blockedLogin.status, 403);

  // Reactivate customer
  const reactRes = await api(`/super-admin/users/${customerUserId}/status`, {
    method: 'PATCH',
    token: superAdminToken,
    body: { isActive: true },
  });
  assert.equal(reactRes.status, 200);
  assert.equal(reactRes.json.data.user.isActive, true);

  // Existing JWT works again once reactivated
  const restoredJwt = await api('/profile', { token: customerToken });
  assert.equal(restoredJwt.status, 200);
});

test('13. Super Admin Orders monitoring + CSV export works cleanly', async () => {
  const listRes = await api('/super-admin/orders?page=1&limit=10', { token: superAdminToken });
  assert.equal(listRes.status, 200);
  assert.ok(Array.isArray(listRes.json.data.items));

  const csvRes = await api('/super-admin/orders?export=csv', { token: superAdminToken });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
  assert.ok(csvRes.rawText.includes('"Order ID","Customer","Email","Subtotal","Shipping Fee","Total","Status"'));
});

test('14. Super Admin Products, Inventory, Payments & Shipments endpoints avoid sensitive credential leaks', async () => {
  const [prodRes, invRes, payRes, shipRes] = await Promise.all([
    api('/super-admin/products?page=1&limit=10', { token: superAdminToken }),
    api('/super-admin/inventory', { token: superAdminToken }),
    api('/super-admin/payments?page=1&limit=10', { token: superAdminToken }),
    api('/super-admin/shipments?page=1&limit=10', { token: superAdminToken }),
  ]);

  assert.equal(prodRes.status, 200);
  assert.equal(invRes.status, 200);
  assert.equal(payRes.status, 200);
  assert.equal(shipRes.status, 200);

  const payString = JSON.stringify(payRes.json.data);
  assert.ok(!payString.includes('"pin"'));
  assert.ok(!payString.includes('"cvv"'));
  assert.ok(!payString.includes('"otp"'));
  assert.ok(Array.isArray(payRes.json.data.items));
});

test('15. Audit logs record sensitive Phase 4 operations cleanly', async () => {
  const logsRes = await api('/super-admin/audit-logs?page=1&limit=25', { token: superAdminToken });
  assert.equal(logsRes.status, 200);
  const actions = logsRes.json.data.items.map((l) => l.action);
  assert.ok(actions.includes('SUPER_ADMIN_USER_SUSPENDED'));
  assert.ok(actions.includes('SUPER_ADMIN_USER_REACTIVATED'));
});

test('16. Database health, exact table row counts, verified backup creation & safe restore flow work', async () => {
  const healthRes = await api('/super-admin/database/health', { token: superAdminToken });
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.json.data.connected, true);
  assert.ok(healthRes.json.data.tableCount >= 20);
  assert.ok(!JSON.stringify(healthRes.json).includes('password'));

  const tablesRes = await api('/super-admin/database/tables', { token: superAdminToken });
  assert.equal(tablesRes.status, 200);
  assert.ok(tablesRes.json.data.tables.some((t) => t.name === 'users' && t.exactRows >= 4));

  // Creating backup without confirmation must be rejected
  const unconfirmedBackup = await api('/super-admin/database/backups', {
    method: 'POST',
    token: superAdminToken,
    body: { confirm: false },
  });
  assert.equal(unconfirmedBackup.status, 400);

  // Create verified backup
  const createBkp = await api('/super-admin/database/backups', {
    method: 'POST',
    token: superAdminToken,
    body: { confirm: true, notes: 'Phase 4 automated verified backup' },
  });
  assert.equal(createBkp.status, 201, JSON.stringify(createBkp.json));
  createdBackupId = createBkp.json.data.backup.id;
  createdBackupFilename = createBkp.json.data.backup.filename;
  assert.ok(createBkp.json.data.backup.checksumSha256);
  assert.equal(createBkp.json.data.backup.existsOnDisk, true);

  // Restore without exact confirmation phrase must fail
  const badRestore = await api('/super-admin/database/restore', {
    method: 'POST',
    token: superAdminToken,
    body: { backupId: createdBackupId, confirmPhrase: 'WRONG_PHRASE' },
  });
  assert.equal(badRestore.status, 400);

  // Execute verified restore with exact phrase (creates pre-restore safety backup too)
  const goodRestore = await api('/super-admin/database/restore', {
    method: 'POST',
    token: superAdminToken,
    body: { backupId: createdBackupId, confirmPhrase: 'RESTORE_LIVE_DATABASE' },
  });
  assert.equal(goodRestore.status, 200, JSON.stringify(goodRestore.json));
  assert.equal(goodRestore.json.data.restored, true);
  assert.ok(goodRestore.json.data.safetyBackupId);

  const listBkps = await api('/super-admin/database/backups', { token: superAdminToken });
  assert.equal(listBkps.status, 200);
  const safetyRow = listBkps.json.data.backups.find((b) => b.id === goodRestore.json.data.safetyBackupId);
  if (safetyRow) safetyBackupFilename = safetyRow.filename;
});

test('17. System settings, integration status sanitization & maintenance flag work', async () => {
  const getSettings = await api('/super-admin/settings', { token: superAdminToken });
  assert.equal(getSettings.status, 200);
  assert.ok(getSettings.json.data.providers && typeof getSettings.json.data.providers === 'object');
  // Ensure no raw secrets or API keys leak in provider statuses
  const serialized = JSON.stringify(getSettings.json.data.providers);
  assert.ok(!serialized.includes('JWT_SECRET'));
  assert.ok(!serialized.includes('BEGIN PRIVATE KEY'));

  const patchSettings = await api('/super-admin/settings', {
    method: 'PATCH',
    token: superAdminToken,
    body: {
      commissionRate: 6.5,
      maintenanceMode: true,
      allowCustomerRegistration: true,
    },
  });
  assert.equal(patchSettings.status, 200);
  assert.equal(Number(patchSettings.json.data.settings.commissionRate), 6.5);
  assert.equal(patchSettings.json.data.settings.maintenanceMode, true);

  const pubStatus = await api('/system/public-status');
  assert.equal(pubStatus.status, 200);
  assert.equal(pubStatus.json.data.maintenanceMode, true);

  // Restore maintenanceMode back to false for clean live experience
  await api('/super-admin/settings', {
    method: 'PATCH',
    token: superAdminToken,
    body: { maintenanceMode: false, commissionRate: 5.0 },
  });
});
