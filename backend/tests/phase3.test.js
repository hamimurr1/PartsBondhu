import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runSeeds } from '../database/seeds/seed.js';

let server;
let baseUrl;
let customerToken;
let merchantToken;
let adminToken;
let otherCustomerToken;

async function api(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function loginAs(email, password = 'password123') {
  const { status, json } = await api('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(status, 200, `Login failed for ${email}: ${JSON.stringify(json)}`);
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
  merchantToken = await loginAs('rafiqul@bhaibhaimotors.com');
  adminToken = await loginAs('admin@partsbondhu.com');

  const reg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Phase3 Second Buyer',
      email: `p3_buyer_${Date.now()}@partsbondhu.com`,
      password: 'password123',
      phone: `+88017${String(Date.now()).slice(-8)}`,
      role: 'customer',
      location: 'Sylhet',
    },
  });
  assert.equal(reg.status, 201);
  otherCustomerToken = reg.json.data.token;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('P3-01: Non-admin roles receive 403 on admin & shipping configuration routes', async () => {
  const r1 = await api('/admin/overview', { token: customerToken });
  const r2 = await api('/admin/overview', { token: merchantToken });
  const r3 = await api('/delivery/shipping-config', { method: 'PATCH', token: merchantToken, body: { dhakaBaseFee: 50 } });
  const r4 = await api('/admin/banners', { method: 'POST', token: customerToken, body: { title: 'Hack Banner' } });

  assert.equal(r1.status, 403);
  assert.equal(r2.status, 403);
  assert.equal(r3.status, 403);
  assert.equal(r4.status, 403);
});

test('P3-02: Admin overview, analytics, taxonomies, banners, announcements & audit logs work from DB', async () => {
  const ov = await api('/admin/overview', { token: adminToken });
  assert.equal(ov.status, 200);
  assert.ok(ov.json.data.kpis.totalCustomers >= 1);
  assert.ok(ov.json.data.kpis.totalMerchants >= 6);
  assert.ok(Array.isArray(ov.json.data.charts.categoryDistribution));
  assert.ok(Array.isArray(ov.json.data.charts.merchantPerformance));
  assert.ok(Array.isArray(ov.json.data.charts.popularProducts));

  // Add taxonomy item cleanly
  const tax = await api('/admin/taxonomies/category', {
    method: 'POST',
    token: adminToken,
    body: { id: 'sensors_ecu', name: 'Sensors & ECU Modules', icon: 'Cpu' },
  });
  assert.equal(tax.status, 201);
  assert.ok(tax.json.data.productCategories.some((c) => c.id === 'sensors_ecu'));

  // Create banner & verify public endpoint
  const ban = await api('/admin/banners', {
    method: 'POST',
    token: adminToken,
    body: { title: 'Phase 3 Genuine Brakes Offer', subtitle: 'Save on OEM pads', placement: 'marketplace' },
  });
  assert.equal(ban.status, 201);
  const createdBanner = ban.json.data.banners.find((b) => b.title === 'Phase 3 Genuine Brakes Offer');
  assert.ok(createdBanner);

  const pubBanners = await api('/banners');
  assert.equal(pubBanners.status, 200);
  assert.ok(pubBanners.json.data.banners.some((b) => b.id === createdBanner.id));

  // Delete test banner cleanly
  const delBan = await api(`/admin/banners/${createdBanner.id}`, { method: 'DELETE', token: adminToken });
  assert.equal(delBan.status, 200);

  // Admin broadcast announcement triggers real notifications
  const ann = await api('/admin/announcements', {
    method: 'POST',
    token: adminToken,
    body: { targetRole: 'customer', title: 'Eid Express Dispatch', message: 'Same-day courier active in Dhaka.' },
  });
  assert.equal(ann.status, 201);
  assert.ok(ann.json.data.sentCount >= 1);

  const logs = await api('/admin/audit-logs', { token: adminToken });
  assert.equal(logs.status, 200);
  assert.ok(logs.json.data.logs.some((l) => l.action === 'ADMIN_ANNOUNCEMENT_SENT'));
});

test('P3-03: Admin complaint resolution, review moderation, and merchant approval trigger notifications', async () => {
  // Customer submits complaint
  const cmpRes = await api('/complaints', {
    method: 'POST',
    token: customerToken,
    body: {
      orderId: 'ORD-99201',
      productId: 'pb-001',
      category: 'delivery_issue',
      subject: 'Packaging corner crushed',
      description: 'Box corner was dented during RedX courier transit.',
    },
  });
  assert.equal(cmpRes.status, 201);
  const cmpId = cmpRes.json.data.id;

  const modBefore = await api('/admin/moderation', { token: adminToken });
  assert.equal(modBefore.status, 200);
  assert.ok(modBefore.json.data.complaints.some((c) => c.id === cmpId));

  const resCmp = await api(`/admin/complaints/${cmpId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'resolved', adminNotes: 'Courier warning issued and cushion packaging enforced.' },
  });
  assert.equal(resCmp.status, 200);
  assert.equal(resCmp.json.data.status, 'resolved');

  // Register merchant, approve via admin -> merchant gets approval notification
  const mEmail = `p3_merch_${Date.now()}@partsbondhu.com`;
  const mReg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Phase3 Auto Owner',
      email: mEmail,
      password: 'password123',
      phone: `+88019${String(Date.now() + 23).slice(-8)}`,
      role: 'merchant',
      shopName: 'Phase3 Motors Hub',
      location: 'Dhaka',
    },
  });
  assert.equal(mReg.status, 201);
  const mShopId = mReg.json.data.user.shopId;
  const mToken = mReg.json.data.token;

  const appRes = await api(`/admin/merchants/${mShopId}/approval`, {
    method: 'PATCH',
    token: adminToken,
    body: { approvalStatus: 'approved' },
  });
  assert.equal(appRes.status, 200);

  const mNotifs = await api('/notifications', { token: mToken });
  assert.equal(mNotifs.status, 200);
  assert.ok(mNotifs.json.data.notifications.some((n) => n.type === 'merchant_approval'));
});

test('P3-04: Delivery couriers, dynamic shipping fees, shipment assignment, tracking privacy & failed return handling', async () => {
  // Update Dhaka courier shipping fee to 140 and verify checkout/validate honors it
  const shipCfg = await api('/delivery/shipping-config', {
    method: 'PATCH',
    token: adminToken,
    body: { dhakaBaseFee: 140, outsideDhakaFee: 210, expressBusFee: 260, freeShippingThreshold: 12000 },
  });
  assert.equal(shipCfg.status, 200);
  assert.equal(shipCfg.json.data.shippingRules.dhakaBaseFee, 140);

  const valRes = await api('/checkout/validate', {
    method: 'POST',
    token: customerToken,
    body: {
      items: [{ productId: 'pb-001', quantity: 1 }],
      addressId: 1,
      paymentMethod: 'cod',
      deliveryMethod: 'courier',
    },
  });
  assert.equal(valRes.status, 200);
  assert.equal(valRes.json.data.pricing.deliveryFee, 140);

  // Restore default shipping rules cleanly after assertion
  await api('/delivery/shipping-config', {
    method: 'PATCH',
    token: adminToken,
    body: { dhakaBaseFee: 120, outsideDhakaFee: 180, expressBusFee: 250, freeShippingThreshold: 10000 },
  });

  // Create order and assign courier
  const ordRes = await api('/orders', {
    method: 'POST',
    token: customerToken,
    body: { items: [{ productId: 'pb-002', quantity: 1 }], addressId: 1, paymentMethod: 'cod' },
  });
  assert.equal(ordRes.status, 201);
  const orderId = ordRes.json.data.order.id;

  const assignRes = await api('/delivery/shipments', {
    method: 'POST',
    token: merchantToken,
    body: { orderId, courierPartnerId: 'courier-steadfast', notes: 'Fragile brake hardware' },
  });
  assert.equal(assignRes.status, 201);
  const shipment = assignRes.json.data.shipment;
  assert.ok(shipment.trackingNumber.startsWith('STEA-BD-'));

  // Other customer cannot view shipment tracking or delivery address (403)
  const deniedTrack = await api(`/delivery/shipments/track/${shipment.trackingNumber}`, { token: otherCustomerToken });
  assert.equal(deniedTrack.status, 403);

  // Owner can track shipment
  const ownerTrack = await api(`/delivery/shipments/track/${shipment.trackingNumber}`, { token: customerToken });
  assert.equal(ownerTrack.status, 200);
  assert.equal(ownerTrack.json.data.shipment.courierName, 'Steadfast Courier');

  // Advance status -> picked_up syncs order to 'shipped'; failed_delivery sets returnStatus='requested'
  const picked = await api(`/delivery/shipments/${shipment.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'picked_up', location: 'Bangshal Hub', description: 'Rider collected parcel' },
  });
  assert.equal(picked.status, 200);

  const ordAfterShip = await api(`/orders/${orderId}`, { token: customerToken });
  assert.equal(ordAfterShip.json.data.order.status, 'shipped');

  const failed = await api(`/delivery/shipments/${shipment.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'failed_delivery', failureReason: 'Phone switched off' },
  });
  assert.equal(failed.status, 200);
  assert.equal(failed.json.data.shipment.returnStatus, 'requested');
});

test('P3-05: Notifications read, preferences, device tokens & provider setup status', async () => {
  const listRes = await api('/notifications', { token: customerToken });
  assert.equal(listRes.status, 200);
  assert.ok(listRes.json.data.notifications.length >= 1);
  assert.ok('fcmPush' in listRes.json.data.providerStatus);
  assert.ok('email' in listRes.json.data.providerStatus);

  const firstId = listRes.json.data.notifications[0].id;
  const markOne = await api(`/notifications/${firstId}/read`, { method: 'PATCH', token: customerToken });
  assert.equal(markOne.status, 200);

  const markAll = await api('/notifications/read-all', { method: 'PATCH', token: customerToken });
  assert.equal(markAll.status, 200);
  assert.equal(markAll.json.data.unreadCount, 0);

  const prefUpdate = await api('/notifications/preferences', {
    method: 'PATCH',
    token: customerToken,
    body: { promotions: false, orderUpdates: true },
  });
  assert.equal(prefUpdate.status, 200);
  assert.equal(prefUpdate.json.data.preferences.promotions, false);

  const devToken = await api('/notifications/devices', {
    method: 'POST',
    token: customerToken,
    body: { token: `fcm-web-demo-token-${Date.now()}`, platform: 'web' },
  });
  assert.equal(devToken.status, 201);
  assert.equal(devToken.json.data.registered, true);
});

test('P3-06: Shop discovery sorts by Haversine distance, filters stock, and hides customer PII', async () => {
  // Search near Bangshal, Dhaka (23.7161, 90.4024)
  const res = await api('/shops?lat=23.7161&lng=90.4024&sort=distance');
  assert.equal(res.status, 200);
  const shops = res.json.data.shops;
  assert.ok(shops.length >= 6);
  assert.equal(shops[0].id, 'shop-1'); // Bhai Bhai Motors in Bangshal is closest
  assert.ok(shops[0].distanceKm <= 0.5);
  assert.equal('ownerEmail' in shops[0], false);

  // Filter shops stocking Yamaha brake pads
  const stocked = await api('/shops?partSearch=2FB-W0046-00');
  assert.equal(stocked.status, 200);
  assert.ok(stocked.json.data.shops.some((s) => s.id === 'shop-1'));

  const detail = await api('/shops/shop-1');
  assert.equal(detail.status, 200);
  assert.ok(detail.json.data.products.length >= 1);
});

test('P3-07: Advanced Meku AI handles Bangla, Banglish, English, shop discovery, rare fallback & capabilities', async () => {
  const caps = await api('/ai/capabilities');
  assert.equal(caps.status, 200);
  assert.equal(caps.json.data.databaseGrounded, true);

  // Banglish live DB query with new condition -> returns real Yamaha brake pad
  const banglish = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'Yamaha FZ V2 brake pad notun lagbe', language: 'bn' },
  });
  assert.equal(banglish.status, 200);
  assert.equal(banglish.json.data.source, 'mysql-database');
  assert.ok(banglish.json.data.recommendedProducts.length >= 1);
  assert.equal(banglish.json.data.recommendedProducts[0].partNumber, '2FB-W0046-00');

  // Bangla clarifying question when model/condition incomplete
  const banglaAsk = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'আমার বাইকের ব্রেক প্যাড লাগবে', language: 'bn' },
  });
  assert.equal(banglaAsk.status, 200);
  assert.equal(banglaAsk.json.data.recommendedProducts.length, 0);
  assert.ok(banglaAsk.json.data.quickReplies.length >= 2);

  // Shop discovery query
  const shopAsk = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'Bangshal e shop kothay?', language: 'bn' },
  });
  assert.equal(shopAsk.status, 200);
  assert.ok(shopAsk.json.data.recommendedShops.length >= 1);

  // English nonexistent part for known brand/model -> honest not-found, zero invented products
  const missing = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'Need new turbocharger for Tata Ace 207 2022', language: 'en' },
  });
  assert.equal(missing.status, 200);
  assert.equal(missing.json.data.outcomeState, 'not-found');
  assert.equal(missing.json.data.recommendedProducts.length, 0);
});
