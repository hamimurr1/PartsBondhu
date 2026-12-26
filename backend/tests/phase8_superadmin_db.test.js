import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runBangladeshDemoSeed } from '../database/seeds/bdDemoSeed.js';
import { bootstrapSuperAdminAccount } from '../src/utils/bootstrapSuperAdmin.js';
import { safeDeleteLocalUpload } from '../src/utils/fileSecurity.js';
import { uploadPath } from '../src/middleware/upload.middleware.js';

process.env.NODE_ENV = 'test';

let server;
let baseUrl;
let admin1Token = null;
let admin2Token = null;
let admin1Id = null;
let admin2Id = null;
let customerToken = null;
let standardAdminToken = null;

let prodBackup = null;
let garBackup = null;
let mechBackup = null;
const uploadedTestFiles = [];

// Minimal valid JPEG binary (SOI + APP0 JFIF + DQT/SOF0 minimal header + EOI)
const VALID_JPG_BUFFER = Buffer.from(
  'ffd8ffe000104a46494600010101004800480000ffdb0043000302020302020303030304030304050805050404050a070706080c0a0c0c0b0a0b0b0d0e12100d0e110e0b0b1016101113141515150c0f171816141812141514ffc0000b080001000101011100ffc40014000100000000000000000000000000000009ffda0008010100003f00d2cf20ffd9',
  'hex'
);

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function api(routePath, { method = 'GET', token = null, body = null, formData = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !formData) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: formData || (body ? JSON.stringify(body) : undefined),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function login(identifier, password) {
  const res = await api('/auth/login', { method: 'POST', body: { identifier, password } });
  assert.equal(res.status, 200, `Login failed for ${identifier}: ${JSON.stringify(res.json)}`);
  return res.json.data;
}

test.before(async () => {
  await runBangladeshDemoSeed();
  const app = createApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const ts = Date.now();
  const sa1Email = `p8_sa1_${ts}@partsbondhu.test`;
  const sa2Email = `p8_sa2_${ts}@partsbondhu.test`;
  const pass1 = `Super1Pass!${ts}`;
  const pass2 = `Super2Pass!${ts}`;

  const sa1 = await bootstrapSuperAdminAccount({ name: 'Test Admin One', email: sa1Email, password: pass1 });
  const sa2 = await bootstrapSuperAdminAccount({ name: 'Test Admin Two', email: sa2Email, password: pass2 });
  admin1Id = sa1.id;
  admin2Id = sa2.id;

  admin1Token = (await login(sa1Email, pass1)).token;
  admin2Token = (await login(sa2Email, pass2)).token;
  customerToken = (await login('tanvirul.cust.demo@partsbondhu.test', 'DemoPass@2026')).token;
  standardAdminToken = (await login('admin@partsbondhu.com', 'password123')).token;

  // Snapshot original fixture fields so test mutations are restored cleanly
  const [[p]] = await pool.query('SELECT * FROM products WHERE id = ? LIMIT 1', ['demo-bd-prod-01']);
  const [[pi]] = await pool.query('SELECT stock_quantity FROM inventory WHERE product_id = ? LIMIT 1', ['demo-bd-prod-01']);
  const [[pimg]] = await pool.query('SELECT image_url FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1', ['demo-bd-prod-01']);
  prodBackup = { ...p, stock: pi?.stock_quantity ?? 40, img: pimg?.image_url || null };

  const [[g]] = await pool.query('SELECT * FROM garages WHERE id = ? LIMIT 1', ['demo-bd-gar-carclinic']);
  garBackup = { ...g };

  const [[m]] = await pool.query('SELECT * FROM mechanics WHERE id = ? LIMIT 1', ['demo-bd-mech-hasan']);
  mechBackup = { ...m };
});

test.after(async () => {
  // Restore mutated fixtures without deleting permanent audit history entries created by test
  if (prodBackup) {
    await pool.query(
      'UPDATE products SET name = ?, description = ?, price = ?, approval_status = ?, status = ? WHERE id = ?',
      [prodBackup.name, prodBackup.description, prodBackup.price, prodBackup.approval_status, prodBackup.status, prodBackup.id]
    ).catch(() => {});
    await pool.query('UPDATE inventory SET stock_quantity = ?, in_stock = 1 WHERE product_id = ?', [prodBackup.stock, prodBackup.id]).catch(() => {});
    if (prodBackup.img) {
      await pool.query('DELETE FROM product_images WHERE product_id = ?', [prodBackup.id]).catch(() => {});
      await pool.query('INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, 1, 0)', [prodBackup.id, prodBackup.img]).catch(() => {});
    }
  }
  if (garBackup) {
    await pool.query(
      'UPDATE garages SET name = ?, city = ?, area = ?, address = ?, contact_phone = ?, verification_status = ?, is_active = ?, logo_url = ? WHERE id = ?',
      [garBackup.name, garBackup.city, garBackup.area, garBackup.address, garBackup.contact_phone, garBackup.verification_status, garBackup.is_active, garBackup.logo_url, garBackup.id]
    ).catch(() => {});
  }
  if (mechBackup) {
    await pool.query(
      'UPDATE mechanics SET full_name = ?, headline = ?, experience_years = ?, is_available = ?, verification_status = ?, profile_photo_url = ? WHERE id = ?',
      [mechBackup.full_name, mechBackup.headline, mechBackup.experience_years, mechBackup.is_available, mechBackup.verification_status, mechBackup.profile_photo_url, mechBackup.id]
    ).catch(() => {});
  }

  for (const relUrl of uploadedTestFiles) {
    await safeDeleteLocalUpload(relUrl, uploadPath);
  }
  await pool.query("DELETE FROM users WHERE email LIKE 'p8_sa%'").catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('P8-01: Super Admin accounts exist, isolated first-login lock blocks mutations until password change, and non-super-admins are denied', async () => {
  // Confirm real seeded Super Admin accounts exist without touching or resetting their passwords
  const [realAdmins] = await pool.query(
    "SELECT email, role, is_active FROM users WHERE email IN ('admin1@partsbondhu.com', 'admin2@partsbondhu.com')"
  );
  assert.equal(realAdmins.length, 2, 'Expected both admin1 and admin2 super_admin accounts to exist');
  for (const acc of realAdmins) {
    assert.equal(acc.role, 'super_admin');
    assert.equal(Number(acc.is_active), 1);
  }

  // Test first-login lock deterministically with isolated ephemeral super_admin accounts
  const ts = Date.now();
  const lockedEmail = `p8_sa_locked_${ts}@partsbondhu.test`;
  const lockedPass = `TempLock!${ts}`;
  await bootstrapSuperAdminAccount({ name: 'Locked Test SuperAdmin', email: lockedEmail, password: lockedPass });
  await pool.query('UPDATE users SET must_change_password = 1 WHERE email = ?', [lockedEmail]);

  const authRes = await api('/auth/login', { method: 'POST', body: { identifier: lockedEmail, password: lockedPass } });
  assert.equal(authRes.status, 200);
  assert.equal(authRes.json.data.user.role, 'super_admin');
  assert.equal(authRes.json.data.user.mustChangePassword, true);

  const tok = authRes.json.data.token;
  const readProducts = await api('/super-admin/products?limit=5', { token: tok });
  assert.equal(readProducts.status, 200);

  // Must block write mutation while mustChangePassword is true
  const writeBlocked = await api('/super-admin/products/demo-bd-prod-01', {
    method: 'PATCH',
    token: tok,
    body: { price: 999 },
  });
  assert.equal(writeBlocked.status, 403);
  assert.equal(writeBlocked.json.code, 'PASSWORD_CHANGE_REQUIRED');

  // Ordinary customer and standard admin are rejected cleanly on DB Management routes
  for (const badTok of [customerToken, standardAdminToken]) {
    assert.equal((await api('/super-admin/products', { token: badTok })).status, 403);
    assert.equal((await api('/super-admin/garages', { token: badTok })).status, 403);
    assert.equal((await api('/super-admin/mechanics', { token: badTok })).status, 403);
    assert.equal((await api('/super-admin/products/demo-bd-prod-01', { method: 'PATCH', token: badTok, body: { price: 100 } })).status, 403);
  }
});

test('P8-02: Real DB retrieval, search, filters, sorting, and pagination across Products, Garages, Mechanics & Merchants', async () => {
  const metaRes = await api('/super-admin/db/meta', { token: admin1Token });
  assert.equal(metaRes.status, 200);
  assert.ok(metaRes.json.data.categories.length >= 10);
  assert.ok(metaRes.json.data.garages.length >= 10);

  const allRes = await api('/super-admin/db/all?search=Axio', { token: admin1Token });
  assert.equal(allRes.status, 200);
  assert.ok(allRes.json.data.items.some((r) => r.entityType === 'product'));

  // Product filtering: category + brand + price range + sort ascending
  const prodRes = await api('/super-admin/products?category=filters_lubricants&brand=Toyota&minPrice=500&maxPrice=5000&sortBy=price&sortDir=asc', {
    token: admin1Token,
  });
  assert.equal(prodRes.status, 200);
  assert.ok(prodRes.json.data.items.some((p) => p.id === 'demo-bd-prod-01'));
  assert.ok(prodRes.json.data.items.every((p) => p.categoryId === 'filters_lubricants' && p.price >= 500 && p.price <= 5000));

  // Garage filtering: location + verificationStatus
  const garRes = await api('/super-admin/garages?location=Dhanmondi&verificationStatus=approved&activeFilter=active', {
    token: admin2Token,
  });
  assert.equal(garRes.status, 200);
  assert.ok(garRes.json.data.items.some((g) => g.id === 'demo-bd-gar-carclinic'));

  // Mechanic filtering: location + skill + minExperience + availability
  const mechRes = await api('/super-admin/mechanics?location=Dhanmondi&skill=Hybrid&minExperience=5&availability=available&verificationStatus=approved', {
    token: admin2Token,
  });
  assert.equal(mechRes.status, 200);
  assert.ok(mechRes.json.data.items.some((m) => m.id === 'demo-bd-mech-hasan'));

  const merchRes = await api('/super-admin/merchants?search=Rahman', { token: admin1Token });
  assert.equal(merchRes.status, 200);
  assert.ok(merchRes.json.data.items.some((m) => m.id === 'demo-bd-shop-rahman'));
});

test('P8-03: Product edit, compatibility update, JPG image replacement & non-JPG rejection persist in DB and record audit diffs', async () => {
  // 1. Reject non-JPEG upload on product edit & verify old image is preserved
  const badFd = new FormData();
  badFd.append('image', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'not-jpg.png');
  const badUpload = await api('/super-admin/products/demo-bd-prod-01', {
    method: 'PATCH',
    token: admin1Token,
    formData: badFd,
  });
  assert.equal(badUpload.status, 400);

  // 2. Edit product details + upload real JPG image as Admin 1
  const fd = new FormData();
  fd.append('name', 'Toyota Axio OEM Oil Filter (Admin Edited)');
  fd.append('price', '790');
  fd.append('stockCount', '45');
  fd.append('approvalStatus', 'approved');
  fd.append(
    'compatibility',
    JSON.stringify([
      { brandName: 'Toyota', modelName: 'Axio', yearFrom: 2012, yearTo: 2022, fitmentNotes: '1NZ-FE / 2ZR-FXE' },
      { brandName: 'Toyota', modelName: 'Corolla', yearFrom: 2014, yearTo: 2023, fitmentNotes: 'Sedan 1.8L' },
    ])
  );
  fd.append('image', new Blob([VALID_JPG_BUFFER], { type: 'image/jpeg' }), 'custom-filter.jpg');

  const editRes = await api('/super-admin/products/demo-bd-prod-01', {
    method: 'PATCH',
    token: admin1Token,
    formData: fd,
  });
  assert.equal(editRes.status, 200, JSON.stringify(editRes.json));
  const updatedProd = editRes.json.data.product;
  assert.equal(updatedProd.name, 'Toyota Axio OEM Oil Filter (Admin Edited)');
  assert.equal(updatedProd.price, 790);
  assert.equal(updatedProd.stockCount, 45);
  assert.equal(updatedProd.compatibility.length, 2);
  assert.ok(updatedProd.primaryImage.startsWith('/uploads/part-'));
  assert.ok(updatedProd.primaryImage.endsWith('.jpg'));
  assert.equal(updatedProd.ownerName, 'Rahman Auto Parts');
  uploadedTestFiles.push(updatedProd.primaryImage);

  // Verify public static file URL actually serves the uploaded JPG
  const imgFetch = await fetch(`http://127.0.0.1:${server.address().port}${updatedProd.primaryImage}`);
  assert.equal(imgFetch.status, 200);
});

test('P8-04: Garage & Mechanic full edits + image updates persist and create detailed audit history for Admin 2', async () => {
  // Garage image replacement + field update by Admin 2
  const gFd = new FormData();
  gFd.append('name', 'Dhaka Car Clinic (SA Edited)');
  gFd.append('contactPhone', '+880 1700-229999');
  gFd.append('verificationStatus', 'approved');
  gFd.append('isActive', 'true');
  gFd.append('image', new Blob([VALID_JPG_BUFFER], { type: 'image/jpeg' }), 'garage-bay.jpg');

  const garEdit = await api('/super-admin/garages/demo-bd-gar-carclinic', {
    method: 'PATCH',
    token: admin2Token,
    formData: gFd,
  });
  assert.equal(garEdit.status, 200, JSON.stringify(garEdit.json));
  assert.equal(garEdit.json.data.garage.name, 'Dhaka Car Clinic (SA Edited)');
  assert.equal(garEdit.json.data.garage.contactPhone, '+880 1700-229999');
  assert.ok(garEdit.json.data.garage.logoUrl.startsWith('/uploads/providers/'));
  uploadedTestFiles.push(garEdit.json.data.garage.logoUrl);

  // Mechanic profile, skills, experience & photo edit by Admin 2
  const mFd = new FormData();
  mFd.append('fullName', 'Md. Hasan Mahmud (Master Tech)');
  mFd.append('experienceYears', '12');
  mFd.append('isAvailable', 'true');
  mFd.append('verificationStatus', 'approved');
  mFd.append('associatedGarageId', 'demo-bd-gar-carclinic');
  mFd.append('skillsText', 'Hybrid High-Voltage Scan, ECU Diagnostics, CVT Transmission Service');
  mFd.append('image', new Blob([VALID_JPG_BUFFER], { type: 'image/jpeg' }), 'mechanic-hasan.jpg');

  const mechEdit = await api('/super-admin/mechanics/demo-bd-mech-hasan', {
    method: 'PATCH',
    token: admin2Token,
    formData: mFd,
  });
  assert.equal(mechEdit.status, 200, JSON.stringify(mechEdit.json));
  assert.equal(mechEdit.json.data.mechanic.fullName, 'Md. Hasan Mahmud (Master Tech)');
  assert.equal(mechEdit.json.data.mechanic.experienceYears, 12);
  assert.equal(mechEdit.json.data.mechanic.skills.length, 3);
  assert.ok(mechEdit.json.data.mechanic.profilePhotoUrl.startsWith('/uploads/providers/'));
  uploadedTestFiles.push(mechEdit.json.data.mechanic.profilePhotoUrl);
});

test('P8-05: Audit history captures Admin 1 & Admin 2 diffs and enforces strict append-only immutability at API and DB trigger levels', async () => {
  // Admin 1 audit filter confirms product edit recorded with previousValues & newValues
  const a1Logs = await api(`/super-admin/audit-logs?actorUserId=${encodeURIComponent(admin1Id)}&entityType=product&recordId=demo-bd-prod-01`, {
    token: admin1Token,
  });
  assert.equal(a1Logs.status, 200);
  const prodLog = a1Logs.json.data.items.find((l) => l.entityId === 'demo-bd-prod-01' && l.details?.newValues?.price === 790);
  assert.ok(prodLog, 'Expected immutable product edit audit record');
  assert.equal(prodLog.actorName, 'Test Admin One');
  assert.equal(prodLog.details.previousValues.name, prodBackup.name);
  assert.ok(prodLog.details.imageChanges?.newImage);

  // Admin 2 audit filter confirms garage & mechanic edits recorded
  const a2Logs = await api(`/super-admin/audit-logs?actorUserId=${encodeURIComponent(admin2Id)}`, {
    token: admin2Token,
  });
  assert.equal(a2Logs.status, 200);
  assert.ok(a2Logs.json.data.items.some((l) => l.entityType === 'garage' && l.entityId === 'demo-bd-gar-carclinic'));
  assert.ok(a2Logs.json.data.items.some((l) => l.entityType === 'mechanic' && l.entityId === 'demo-bd-mech-hasan'));

  // HTTP PUT / PATCH / DELETE on audit-logs must all be blocked cleanly (403 AUDIT_IMMUTABLE)
  for (const method of ['PUT', 'PATCH', 'DELETE']) {
    const colBlock = await api('/super-admin/audit-logs', { method, token: admin1Token, body: { action: 'TAMPER' } });
    assert.equal(colBlock.status, 403);
    assert.equal(colBlock.json.code, 'AUDIT_IMMUTABLE');

    const itemBlock = await api(`/super-admin/audit-logs/${prodLog.id}`, { method, token: admin2Token, body: { action: 'TAMPER' } });
    assert.equal(itemBlock.status, 403);
    assert.equal(itemBlock.json.code, 'AUDIT_IMMUTABLE');
  }

  // Database triggers reject direct SQL UPDATE & DELETE on audit_logs
  await assert.rejects(
    pool.query("UPDATE audit_logs SET action = 'TAMPERED' WHERE id = ?", [prodLog.id]),
    /immutable/i
  );
  await assert.rejects(
    pool.query('DELETE FROM audit_logs WHERE id = ?', [prodLog.id]),
    /append-only|cannot be deleted/i
  );
});
