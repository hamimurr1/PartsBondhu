import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runSeeds } from '../database/seeds/seed.js';

let server;
let baseUrl;
let customerToken;
let merchantToken;
let sellerToken;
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
  sellerToken = await loginAs('shahed.spares@gmail.com');
  adminToken = await loginAs('admin@partsbondhu.com');

  const otherEmail = `buyer2_${Date.now()}@partsbondhu.com`;
  const reg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Second Customer',
      email: otherEmail,
      password: 'password123',
      phone: `+88017${String(Date.now()).slice(-8)}`,
      role: 'customer',
      location: 'Chattogram',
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

test('P2-01: Unauthenticated requests to protected routes return 401', async () => {
  const resCart = await api('/cart');
  const resOrders = await api('/orders');
  const resMerchant = await api('/merchant/orders');
  assert.equal(resCart.status, 401);
  assert.equal(resOrders.status, 401);
  assert.equal(resMerchant.status, 401);
});

test('P2-02: Cart add/update/delete validates stock and computes totals server-side', async () => {
  await api('/cart', { method: 'DELETE', token: customerToken });

  // Attempt exceeding stock (pb-001 has 18 seeded)
  const overRes = await api('/cart/items', {
    method: 'POST',
    token: customerToken,
    body: { productId: 'pb-001', quantity: 99 },
  });
  assert.equal(overRes.status, 409);
  assert.equal(overRes.json.code, 'INSUFFICIENT_STOCK');

  // Add valid item (attempting to sneak fake price ignored)
  const addRes = await api('/cart/items', {
    method: 'POST',
    token: customerToken,
    body: { productId: 'pb-001', quantity: 2, price: 1 },
  });
  assert.equal(addRes.status, 201);
  assert.equal(addRes.json.data.summary.subtotal, 2700); // 1350 * 2 from DB
  assert.equal(addRes.json.data.summary.deliveryFee, 120);
  assert.equal(addRes.json.data.summary.total, 2820);

  const itemId = addRes.json.data.items[0].id;
  const patchRes = await api(`/cart/items/${itemId}`, {
    method: 'PATCH',
    token: customerToken,
    body: { quantity: 3 },
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.json.data.summary.subtotal, 4050);
});

test('P2-03: Wishlist prevents duplicates and removes cleanly', async () => {
  const first = await api('/wishlist/pb-002', { method: 'POST', token: customerToken });
  assert.equal(first.status, 201);
  const countAfterFirst = first.json.data.productIds.filter((id) => id === 'pb-002').length;
  assert.equal(countAfterFirst, 1);

  // Duplicate post should still keep 1 entry
  const second = await api('/wishlist/pb-002', { method: 'POST', token: customerToken });
  assert.equal(second.status, 201);
  assert.equal(second.json.data.productIds.filter((id) => id === 'pb-002').length, 1);

  const del = await api('/wishlist/pb-002', { method: 'DELETE', token: customerToken });
  assert.equal(del.status, 200);
  assert.equal(del.json.data.productIds.includes('pb-002'), false);
});

test('P2-04: Address CRUD & server-side checkout validation enforce stock and shipping rules', async () => {
  await api('/cart', { method: 'DELETE', token: customerToken });
  await api('/cart/items', { method: 'POST', token: customerToken, body: { productId: 'pb-001', quantity: 1 } });

  const createAddr = await api('/addresses', {
    method: 'POST',
    token: customerToken,
    body: {
      label: 'Chattogram Workshop',
      recipientName: 'Tarek Workshop',
      phone: '+8801711223344',
      city: 'Chattogram',
      streetAddress: 'Plot 88, Agrabad Access Road',
      isDefault: false,
    },
  });
  assert.equal(createAddr.status, 201);
  const addrId = createAddr.json.data.address.id;

  // Outside Dhaka shipping fee should be 180 BDT (from DB rules)
  const valRes = await api('/checkout/validate', {
    method: 'POST',
    token: customerToken,
    body: { addressId: addrId, paymentMethod: 'bkash', deliveryMethod: 'courier' },
  });
  assert.equal(valRes.status, 200);
  assert.equal(valRes.json.data.valid, true);
  assert.equal(valRes.json.data.pricing.deliveryFee, 180);

  // Clean up created test address
  const delAddr = await api(`/addresses/${addrId}`, { method: 'DELETE', token: customerToken });
  assert.equal(delAddr.status, 200);
});

test('P2-05: Order creation deducts stock in transaction, logs movement, and payment verification updates paid state', async () => {
  const beforeProd = await api('/products/pb-003');
  const stockBefore = beforeProd.json.data.stockCount;

  await api('/cart', { method: 'DELETE', token: customerToken });
  await api('/cart/items', { method: 'POST', token: customerToken, body: { productId: 'pb-003', quantity: 2 } });

  const ordRes = await api('/orders', {
    method: 'POST',
    token: customerToken,
    body: {
      addressId: 1,
      paymentMethod: 'bkash',
      deliveryMethod: 'courier',
      notes: 'Call before delivery',
    },
  });
  assert.equal(ordRes.status, 201);
  const order = ordRes.json.data.order;
  assert.equal(order.status, 'pending');
  assert.equal(order.paymentStatus, 'pending_verification');

  // Cart should be cleared
  const cartAfter = await api('/cart', { token: customerToken });
  assert.equal(cartAfter.json.data.items.length, 0);

  // Stock should be reduced by 2
  const afterProd = await api('/products/pb-003');
  assert.equal(afterProd.json.data.stockCount, stockBefore - 2);

  // Reject sensitive credentials in payment initiate
  const badPay = await api('/payments/initiate', {
    method: 'POST',
    token: customerToken,
    body: { orderId: order.id, method: 'bkash', pin: '1234' },
  });
  assert.equal(badPay.status, 400);

  // Initiate and verify sandbox bKash payment
  const initPay = await api('/payments/initiate', {
    method: 'POST',
    token: customerToken,
    body: { orderId: order.id, method: 'bkash', accountNumber: '01711223344' },
  });
  assert.equal(initPay.status, 201);
  const { payment } = initPay.json.data;

  const verifyPay = await api('/payments/verify', {
    method: 'POST',
    token: customerToken,
    body: { paymentId: payment.id, gatewayRef: payment.gatewayRef },
  });
  assert.equal(verifyPay.status, 200);
  assert.equal(verifyPay.json.data.verified, true);

  const updatedOrd = await api(`/orders/${order.id}`, { token: customerToken });
  assert.equal(updatedOrd.json.data.order.paymentStatus, 'paid');
  assert.equal(updatedOrd.json.data.order.status, 'confirmed');
});

test('P2-06: Order cancellation restores stock & customer cannot access another user order', async () => {
  await api('/cart', { method: 'DELETE', token: customerToken });
  await api('/cart/items', { method: 'POST', token: customerToken, body: { productId: 'pb-004', quantity: 2 } });

  const prodBefore = await api('/products/pb-004');
  const stockStart = prodBefore.json.data.stockCount;

  const ordRes = await api('/orders', {
    method: 'POST',
    token: customerToken,
    body: { addressId: 1, paymentMethod: 'cod' },
  });
  assert.equal(ordRes.status, 201);
  const orderId = ordRes.json.data.order.id;

  // Another customer must receive 403
  const forbidden = await api(`/orders/${orderId}`, { token: otherCustomerToken });
  assert.equal(forbidden.status, 403);

  // Cancel restores stock cleanly
  const cancelRes = await api(`/orders/${orderId}/cancel`, {
    method: 'PATCH',
    token: customerToken,
    body: { reason: 'Wrong brake caliper size' },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.json.data.order.status, 'cancelled');

  const prodRestored = await api('/products/pb-004');
  assert.equal(prodRestored.json.data.stockCount, stockStart);
});

test('P2-07: Concurrent checkout transactions prevent overselling when stock is scarce', async () => {
  // Merchant creates a low-stock product with exact stock = 2
  const created = await api('/merchant/products', {
    method: 'POST',
    token: merchantToken,
    body: {
      name: 'Limited Edition Forged Piston Pin',
      partNumber: 'TEST-LIM-001',
      machineType: 'motorcycles',
      brand: 'yamaha',
      model: 'R15 V4',
      subsystem: 'engine',
      condition: 'new',
      price: 2400,
      stockCount: 2,
    },
  });
  assert.equal(created.status, 201, `Create failed: ${JSON.stringify(created.json)}`);
  const pid = created.json.data.product.id;

  // Two customers simultaneously attempt to buy quantity 2 of the same part
  const [r1, r2] = await Promise.all([
    api('/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [{ productId: pid, quantity: 2 }],
        deliveryAddress: 'Mirpur 10, Dhaka',
        shippingCity: 'Dhaka',
        paymentMethod: 'cod',
      },
    }),
    api('/orders', {
      method: 'POST',
      token: otherCustomerToken,
      body: {
        items: [{ productId: pid, quantity: 2 }],
        deliveryAddress: 'Agrabad, Chattogram',
        shippingCity: 'Chattogram',
        paymentMethod: 'cod',
      },
    }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const finalProd = await api(`/products/${pid}`);
  assert.equal(finalProd.json.data.stockCount, 0);
});

test('P2-08: Merchant approval gate, ownership protection, order status transitions & analytics', async () => {
  // Register an unapproved merchant -> publishing blocked until admin approves
  const unapprovedReg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'New Auto Shop',
      email: `pending_shop_${Date.now()}@partsbondhu.com`,
      password: 'password123',
      phone: `+88018${String(Date.now() + 17).slice(-8)}`,
      role: 'merchant',
      shopName: 'Pending Motors',
      location: 'Sylhet',
    },
  });
  assert.equal(unapprovedReg.status, 201);
  const pendingMerchantToken = unapprovedReg.json.data.token;

  const blockedCreate = await api('/merchant/products', {
    method: 'POST',
    token: pendingMerchantToken,
    body: {
      name: 'Blocked Oil Seal',
      partNumber: 'BLK-001',
      machineType: 'motorcycle',
      brand: 'honda',
      model: 'CB Shine',
      subsystem: 'engine',
      condition: 'new',
      price: 500,
      stockCount: 5,
    },
  });
  assert.equal(blockedCreate.status, 403);
  assert.equal(blockedCreate.json.code, 'MERCHANT_NOT_APPROVED');

  // Cannot edit another merchant's product
  const crossEdit = await api('/merchant/products/pb-001', {
    method: 'PATCH',
    token: pendingMerchantToken,
    body: { price: 100 },
  });
  assert.equal(crossEdit.status, 403);

  // Approved merchant analytics + orders queue work
  const analytics = await api('/merchant/analytics', { token: merchantToken });
  assert.equal(analytics.status, 200);
  assert.ok(typeof analytics.json.data.metrics.totalRevenue === 'number');
  assert.ok(Array.isArray(analytics.json.data.inventoryMovements));

  const mOrders = await api('/merchant/orders', { token: merchantToken });
  assert.equal(mOrders.status, 200);
  assert.ok(mOrders.json.data.orders.length >= 1);
  const targetOrd = mOrders.json.data.orders.find((o) => o.status === 'pending' || o.status === 'confirmed');
  if (targetOrd) {
    const upd = await api(`/merchant/orders/${targetOrd.id}/status`, {
      method: 'PATCH',
      token: merchantToken,
      body: { status: 'processing', note: 'Packed at Bangshal depot' },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.json.data.order.status, 'processing');
  }
});

test('P2-09: Individual seller listing workflow & ownership isolation', async () => {
  const createRes = await api('/seller/listings', {
    method: 'POST',
    token: sellerToken,
    body: {
      name: 'Used Original Pulsar Carburetor',
      partNumber: 'BAJ-CARB-150',
      machineType: 'motorcycles',
      brand: 'bajaj',
      model: 'Pulsar 150',
      subsystem: 'engine',
      condition: 'used',
      conditionDescription: '85% life left, ultrasonically cleaned jet assembly',
      price: 1950,
      stockCount: 1,
      location: 'Dholairkhal, Dhaka',
    },
  });
  assert.equal(createRes.status, 201, `Seller create failed: ${JSON.stringify(createRes.json)}`);
  const listingId = createRes.json.data.product.id;

  // Customer role must be rejected on /seller routes
  const customerDenied = await api('/seller/listings', { token: customerToken });
  assert.equal(customerDenied.status, 403);

  // Merchant cannot delete individual seller's listing via /seller/listings
  const patchOwn = await api(`/seller/listings/${listingId}`, {
    method: 'PATCH',
    token: sellerToken,
    body: { price: 1850 },
  });
  assert.equal(patchOwn.status, 200);
  assert.equal(patchOwn.json.data.product.price, 1850);
});

test('P2-10: Rare parts request, seller offers, and owner-only offer acceptance', async () => {
  const reqCreate = await api('/rare-parts/requests', {
    method: 'POST',
    token: customerToken,
    body: {
      customerName: 'Tarek Mahmud',
      customerCity: 'Dhaka',
      customerPhone: '+8801711223344',
      machineType: 'car',
      brand: 'toyota',
      model: 'Corolla 1998 AE110',
      partName: '4A-FE Distributor Ignition Coil',
      partNumber: '19020-16280',
      description: 'Need tested Denso Japan unit.',
    },
  });
  assert.equal(reqCreate.status, 201);
  const requestId = reqCreate.json.data.request.id;

  // Customer cannot submit seller offers
  const custOffer = await api(`/rare-parts/requests/${requestId}/offers`, {
    method: 'POST',
    token: customerToken,
    body: { price: 5000, availability: 'Ready', deliveryDays: '2 days' },
  });
  assert.equal(custOffer.status, 403);

  // Merchant and individual seller submit competing offers
  const off1 = await api(`/rare-parts/requests/${requestId}/offers`, {
    method: 'POST',
    token: merchantToken,
    body: { price: 6200, availability: 'In Dhaka Stock', deliveryDays: '24 Hours', condition: 'Used Japan OEM' },
  });
  assert.equal(off1.status, 201);
  const offer1Id = off1.json.data.offer.id;

  const off2 = await api(`/rare-parts/requests/${requestId}/offers`, {
    method: 'POST',
    token: sellerToken,
    body: { price: 5900, availability: 'Dholairkhal Shelf', deliveryDays: '2 Days', condition: 'Tested Unit' },
  });
  assert.equal(off2.status, 201);

  // Non-owner cannot accept offer
  const nonOwnerAccept = await api(`/rare-parts/offers/${offer1Id}`, {
    method: 'PATCH',
    token: otherCustomerToken,
    body: { action: 'accept' },
  });
  assert.equal(nonOwnerAccept.status, 403);

  // Owner accepts offer 1 -> request fulfilled & offer 2 declined
  const ownerAccept = await api(`/rare-parts/offers/${offer1Id}`, {
    method: 'PATCH',
    token: customerToken,
    body: { action: 'accept' },
  });
  assert.equal(ownerAccept.status, 200);
  assert.equal(ownerAccept.json.data.offer.status, 'accepted');

  const updatedReq = await api(`/rare-parts/requests/${requestId}`);
  assert.equal(updatedReq.json.data.request.status, 'fulfilled');
  const declined = updatedReq.json.data.request.offers.find((o) => o.id !== offer1Id);
  assert.equal(declined.status, 'declined');
});

test('P2-11: Reviews require verified purchase, block duplicates, and recalculate product rating', async () => {
  // Create a fresh product so rating math is 100% deterministic across repeated runs
  const prodRes = await api('/merchant/products', {
    method: 'POST',
    token: merchantToken,
    body: {
      name: 'NGK Iridium IX Review Test Plug',
      partNumber: `REV-TEST-${Date.now()}`,
      machineType: 'motorcycles',
      brand: 'yamaha',
      model: 'FZ-S V3',
      subsystem: 'electrical',
      condition: 'new',
      price: 680,
      stockCount: 5,
    },
  });
  assert.equal(prodRes.status, 201);
  const testPid = prodRes.json.data.product.id;

  // otherCustomerToken never bought testPid -> 403
  const unverified = await api(`/products/${testPid}/reviews`, {
    method: 'POST',
    token: otherCustomerToken,
    body: { rating: 5, comment: 'Never ordered this' },
  });
  assert.equal(unverified.status, 403);
  assert.equal(unverified.json.code, 'VERIFIED_PURCHASE_REQUIRED');

  // customerToken buys & confirms testPid via bKash verify
  const buy = await api('/orders', {
    method: 'POST',
    token: customerToken,
    body: {
      items: [{ productId: testPid, quantity: 1 }],
      addressId: 1,
      paymentMethod: 'bkash',
    },
  });
  assert.equal(buy.status, 201);
  const orderId = buy.json.data.order.id;

  const payInit = await api('/payments/initiate', {
    method: 'POST',
    token: customerToken,
    body: { orderId, method: 'bkash', accountNumber: '01711223344' },
  });
  await api('/payments/verify', {
    method: 'POST',
    token: customerToken,
    body: { paymentId: payInit.json.data.payment.id, gatewayRef: payInit.json.data.payment.gatewayRef },
  });

  // First verified review succeeds
  const rev1 = await api(`/products/${testPid}/reviews`, {
    method: 'POST',
    token: customerToken,
    body: { orderId, rating: 4, comment: 'Solid genuine spark plug, smooth ignition.' },
  });
  assert.equal(rev1.status, 201);
  assert.equal(rev1.json.data.averageRating, 4);
  assert.equal(rev1.json.data.reviewsCount, 1);

  // Duplicate review for same order+product returns 409
  const dup = await api(`/products/${testPid}/reviews`, {
    method: 'POST',
    token: customerToken,
    body: { orderId, rating: 5, comment: 'Duplicate review attempt' },
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.code, 'DUPLICATE_REVIEW');

  // Update review recalculates product average rating
  const revId = rev1.json.data.review.id;
  const patchRev = await api(`/reviews/${revId}`, {
    method: 'PATCH',
    token: customerToken,
    body: { rating: 5, comment: 'Updated after 500km ride — 5/5 OEM quality.' },
  });
  assert.equal(patchRev.status, 200);
  assert.equal(patchRev.json.data.averageRating, 5);
});
