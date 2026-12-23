import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { runSeeds } from '../database/seeds/seed.js';
import { bootstrapSuperAdminAccount } from '../src/utils/bootstrapSuperAdmin.js';

let server;
let baseUrl;

const ts = Date.now();
let customerToken = null;
let customerUserId = null;
let otherCustomerToken = null;
let garageOwnerToken = null;
let mechanicToken = null;
let adminToken = null;
let superAdminToken = null;

let testVehicleId = null;
let testBookingId = null;
let testJobCardId = null;
let testPartRowId = null;
let testEstimateId1 = null;
let testEstimateId2 = null;
let testInvoiceId = null;
let testWarrantyId = null;
let testClaimId = null;
let testMarketplaceOrderId = null;
let testCatalogProdId = null;
let initialStock = 0;

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function api(routePath, { method = 'GET', token = null, body = null, formData = null, raw = false } = {}) {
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
  if (raw) {
    const ab = await res.arrayBuffer();
    return { status: res.status, headers: res.headers, buffer: Buffer.from(ab) };
  }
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
  const me = await api('/auth/me', { token: customerToken });
  customerUserId = me.json.data.user.id;

  garageOwnerToken = await loginAs('garage@partsbondhu.com');
  mechanicToken = await loginAs('karim.mechanic@partsbondhu.com');
  adminToken = await loginAs('admin@partsbondhu.com');

  const supEmail = `p6_super_${ts}@partsbondhu.com`;
  const supPass = `Sup6!${ts}`;
  await bootstrapSuperAdminAccount({
    name: 'Phase 6 Super Admin',
    email: supEmail,
    phone: `+88019${String(ts + 66).slice(-8)}`,
    password: supPass,
  });
  superAdminToken = await loginAs(supEmail, supPass);

  const otherEmail = `p6_other_${ts}@partsbondhu.com`;
  const regOther = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Phase 6 Other Customer',
      email: otherEmail,
      phone: `+88018${String(ts + 77).slice(-8)}`,
      password: 'Password@2026',
      confirmPassword: 'Password@2026',
      role: 'customer',
    },
  });
  assert.equal(regOther.status, 201);
  otherCustomerToken = regOther.json.data.token;

  const [[prod]] = await pool.query(
    `SELECT p.id, i.stock_quantity
     FROM products p
     INNER JOIN inventory i ON i.product_id = p.id
     WHERE p.status = 'active' AND p.approval_status = 'approved' AND i.stock_quantity >= 5
     ORDER BY p.id ASC LIMIT 1`
  );
  assert.ok(prod, 'Expected active approved seeded product with stock >= 5');
  testCatalogProdId = prod.id;
  initialStock = Number(prod.stock_quantity);
});

test.after(async () => {
  if (testCatalogProdId) {
    await pool.query('UPDATE inventory SET stock_quantity = ? WHERE product_id = ?', [initialStock, testCatalogProdId]).catch(() => {});
  }
  if (testJobCardId) {
    await pool.query('DELETE FROM repair_payments WHERE invoice_id IN (SELECT id FROM repair_invoices WHERE job_card_id = ?)', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_invoice_items WHERE invoice_id IN (SELECT id FROM repair_invoices WHERE job_card_id = ?)', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_invoices WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_warranty_claims WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_warranties WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_estimate_items WHERE estimate_id IN (SELECT id FROM repair_estimates WHERE job_card_id = ?)', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_estimates WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_job_parts WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_labour_charges WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_job_tasks WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_attachments WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_job_status_history WHERE job_card_id = ?', [testJobCardId]).catch(() => {});
    await pool.query('DELETE FROM repair_job_cards WHERE id = ?', [testJobCardId]).catch(() => {});
  }
  if (testMarketplaceOrderId) {
    await pool.query('DELETE FROM order_items WHERE order_id = ?', [testMarketplaceOrderId]).catch(() => {});
    await pool.query('DELETE FROM orders WHERE id = ?', [testMarketplaceOrderId]).catch(() => {});
  }
  if (testBookingId) {
    await pool.query('DELETE FROM service_booking_history WHERE booking_id = ?', [testBookingId]).catch(() => {});
    await pool.query('DELETE FROM service_bookings WHERE id = ?', [testBookingId]).catch(() => {});
  }
  if (testVehicleId) {
    await pool.query('DELETE FROM customer_vehicles WHERE id = ?', [testVehicleId]).catch(() => {});
  }
  await pool.query("DELETE FROM users WHERE email LIKE 'p6_%'").catch(() => {});
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('P6-01: Seeded Phase 6 job card, invoice & warranty load cleanly for authorized actors', async () => {
  const resCust = await api('/repair-jobs/JOB-SEED-001', { token: customerToken });
  assert.equal(resCust.status, 200);
  assert.equal(resCust.json.data.jobCard.jobCardNumber, 'PB-JC-1001');
  assert.equal(resCust.json.data.invoice.invoiceNumber, 'PB-INV-1001');

  const resOther = await api('/repair-jobs/JOB-SEED-001', { token: otherCustomerToken });
  assert.equal(resOther.status, 403);
});

test('P6-02: Booking -> Digital Job Card enforces strict 1:1 uniqueness & blocks duplicate creation', async () => {
  const vehRes = await api('/vehicles', {
    method: 'POST',
    token: customerToken,
    body: {
      machineCategoryId: 'motorcycles',
      brandName: 'Yamaha',
      modelName: 'MT-15',
      vehicleYear: 2024,
      registrationNo: `DHAKA-LA-${String(ts).slice(-4)}`,
      fuelType: 'petrol',
    },
  });
  assert.equal(vehRes.status, 201);
  const createdVeh = vehRes.json.data.vehicles.find((v) => v.modelName === 'MT-15');
  assert.ok(createdVeh);
  testVehicleId = createdVeh.id;

  const bkRes = await api('/service-bookings', {
    method: 'POST',
    token: customerToken,
    body: {
      providerType: 'garage',
      garageId: 'gar-dhaka-01',
      customerVehicleId: testVehicleId,
      preferredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      preferredTimeSlot: '11:00 AM',
      problemDescription: 'Front disc brake squeal and loose chain tension',
      serviceType: 'garage_visit',
    },
  });
  assert.equal(bkRes.status, 201);
  testBookingId = bkRes.json.data.booking.id;

  // Accept booking as garage owner and assign seeded mechanic
  const accRes = await api(`/service-bookings/${testBookingId}/status`, {
    method: 'PATCH',
    token: garageOwnerToken,
    body: { status: 'confirmed', assignedMechanicId: 'mech-dhaka-01' },
  });
  assert.equal(accRes.status, 200);

  // Create job card from booking
  const jcRes = await api('/repair-jobs', {
    method: 'POST',
    token: garageOwnerToken,
    body: { bookingId: testBookingId, assignedMechanicId: 'mech-dhaka-01' },
  });
  assert.equal(jcRes.status, 201);
  testJobCardId = jcRes.json.data.jobCard.id;

  // Duplicate job card on same booking must fail 409
  const dupRes = await api('/repair-jobs', {
    method: 'POST',
    token: garageOwnerToken,
    body: { bookingId: testBookingId },
  });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.json.code, 'DUPLICATE_JOB_CARD');
});

test('P6-03: Strict status state machine blocks premature in_progress before estimate approval', async () => {
  // Unrelated customer blocked
  const badActor = await api(`/repair-jobs/${testJobCardId}/status`, {
    method: 'PATCH',
    token: otherCustomerToken,
    body: { status: 'inspection' },
  });
  assert.equal(badActor.status, 403);

  // Valid intake -> inspection -> diagnosis
  const s1 = await api(`/repair-jobs/${testJobCardId}/status`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { status: 'inspection', note: 'Lift bay intake started' },
  });
  assert.equal(s1.status, 200);

  const diagRes = await api(`/repair-jobs/${testJobCardId}/diagnosis`, {
    method: 'PATCH',
    token: mechanicToken,
    body: {
      diagnosis: 'Front pads worn below 1.2mm; chain sprocket teeth hooked',
      inspectionNotes: 'Rotor runout normal (0.04mm)',
      repairRecommendations: 'Replace front brake pad set and lubricate drive chain',
      inspectionChecklist: [
        { item: 'Front brake pads', ok: false, note: 'Replace' },
        { item: 'Disc rotor', ok: true, note: 'Clean' },
      ],
    },
  });
  assert.equal(diagRes.status, 200);
  assert.equal(diagRes.json.data.jobCard.repairStatus, 'diagnosis');

  // Trying to start repair work before estimate approval must fail
  const blockedStart = await api(`/repair-jobs/${testJobCardId}/status`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { status: 'in_progress' },
  });
  assert.equal(blockedStart.status, 400);
  assert.ok(['INVALID_STATUS_TRANSITION', 'ESTIMATE_APPROVAL_REQUIRED'].includes(blockedStart.json.code));
});

test('P6-04: Adding catalog parts does NOT prematurely reduce stock; marketplace order reduces once & prevents duplicate ordering', async () => {
  // Add catalog part (qty 2) to job card
  const addPart = await api(`/repair-jobs/${testJobCardId}/parts`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { sourceType: 'partsbondhu_marketplace', productId: testCatalogProdId, quantity: 2 },
  });
  assert.equal(addPart.status, 201);
  testPartRowId = addPart.json.data.parts[0].id;

  // Verify stock has NOT changed yet
  const [[prodBeforeOrder]] = await pool.query('SELECT stock_quantity FROM inventory WHERE product_id = ?', [testCatalogProdId]);
  assert.equal(Number(prodBeforeOrder.stock_quantity), initialStock, 'Adding part to estimate must NOT reduce inventory');

  // Add labour charge
  const addLabour = await api(`/repair-jobs/${testJobCardId}/labour`, {
    method: 'POST',
    token: mechanicToken,
    body: { labourDescription: 'Front caliper clean & pad installation', hours: 1.5, rate: 400 },
  });
  assert.equal(addLabour.status, 201);

  // Add repair task and test timestamps
  const addTask = await api(`/repair-jobs/${testJobCardId}/tasks`, {
    method: 'POST',
    token: mechanicToken,
    body: { taskTitle: 'Replace front brake pads', taskDescription: 'Torque caliper bolts to spec' },
  });
  assert.equal(addTask.status, 201);
  const taskId = addTask.json.data.tasks[0].id;

  const startTask = await api(`/repair-jobs/${testJobCardId}/tasks/${taskId}`, {
    method: 'PATCH',
    token: mechanicToken,
    body: { taskStatus: 'in_progress' },
  });
  assert.equal(startTask.status, 200);
  assert.ok(startTask.json.data.tasks[0].startedAt);

  // Order required marketplace parts now
  const orderRes = await api(`/repair-jobs/${testJobCardId}/parts/order`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { partRowIds: [testPartRowId], deliveryAddress: 'Garage Bay 2, Tejgaon, Dhaka', paymentMethod: 'cod' },
  });
  assert.equal(orderRes.status, 201);
  testMarketplaceOrderId = orderRes.json.data.order.id;

  const [[prodAfterOrder]] = await pool.query('SELECT stock_quantity FROM inventory WHERE product_id = ?', [testCatalogProdId]);
  assert.equal(Number(prodAfterOrder.stock_quantity), initialStock - 2, 'Order should deduct stock exactly once');

  // Re-ordering the exact same part row must be blocked (409)
  const dupOrder = await api(`/repair-jobs/${testJobCardId}/parts/order`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { partRowIds: [testPartRowId], deliveryAddress: 'Garage Bay 2' },
  });
  assert.equal(dupOrder.status, 409);
  assert.equal(dupOrder.json.code, 'PART_ALREADY_ORDERED');
});

test('P6-05: Estimate totals are server-computed; viewing never approves; garage cannot self-approve; customer workflow works', async () => {
  // Send spoofed grandTotal=1 to ensure server recalculates
  const estRes1 = await api(`/repair-jobs/${testJobCardId}/estimates`, {
    method: 'POST',
    token: garageOwnerToken,
    body: {
      additionalCharges: 150,
      discount: 50,
      tax: 0,
      grandTotal: 1,
      notes: 'Initial estimate revision 1',
      sendToCustomer: true,
    },
  });
  assert.equal(estRes1.status, 201);
  testEstimateId1 = estRes1.json.data.estimateId;

  const est1 = estRes1.json.data.jobCard.estimates.find((e) => e.id === testEstimateId1);
  const expectedGrand = Number(est1.partsTotal) + Number(est1.labourTotal) + 150 - 50;
  assert.equal(Number(est1.grandTotal), expectedGrand, 'Server must compute authoritative grand_total');
  assert.equal(est1.approvalStatus, 'pending_approval');

  // Viewing estimate (GET) must NOT approve it
  const viewEst = await api(`/repair-estimates/${testEstimateId1}`, { token: customerToken });
  assert.equal(viewEst.status, 200);
  assert.equal(viewEst.json.data.estimate.approval_status, 'pending_approval');

  // Garage owner trying to approve on behalf of customer must fail (403)
  const selfApprove = await api(`/repair-estimates/${testEstimateId1}/respond`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { decision: 'approve' },
  });
  assert.equal(selfApprove.status, 403);

  // Customer requesting clarification without note fails (400)
  const emptyClarify = await api(`/repair-estimates/${testEstimateId1}/respond`, {
    method: 'POST',
    token: customerToken,
    body: { decision: 'clarify' },
  });
  assert.equal(emptyClarify.status, 400);

  // Customer asks clarification cleanly
  const clarifyOk = await api(`/repair-estimates/${testEstimateId1}/respond`, {
    method: 'POST',
    token: customerToken,
    body: { decision: 'clarify', note: 'Please confirm if the 150 BDT diagnostic fee is waived on repair.' },
  });
  assert.equal(clarifyOk.status, 200);

  // Garage sends Revision 2 waiving diagnostic fee
  const estRes2 = await api(`/repair-jobs/${testJobCardId}/estimates`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { additionalCharges: 0, discount: 0, tax: 0, notes: 'Waived diagnostic fee', sendToCustomer: true },
  });
  assert.equal(estRes2.status, 201);
  testEstimateId2 = estRes2.json.data.estimateId;

  // Customer approves Revision 2
  const approveRes = await api(`/repair-estimates/${testEstimateId2}/respond`, {
    method: 'POST',
    token: customerToken,
    body: { decision: 'approve' },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.data.jobCard.repairStatus, 'approved');
  assert.equal(approveRes.json.data.jobCard.approvalStatus, 'approved');
});

test('P6-06: Repair progression -> Private attachment -> Invoice -> Real PDFKit PDF -> Payment security & settlement', async () => {
  // Now in_progress -> quality_check -> completed succeed
  for (const nextStatus of ['in_progress', 'quality_check', 'completed']) {
    const r = await api(`/repair-jobs/${testJobCardId}/status`, {
      method: 'PATCH',
      token: mechanicToken,
      body: { status: nextStatus },
    });
    assert.equal(r.status, 200);
  }

  // Private upload & authorized view
  const fd = new FormData();
  fd.append('fileType', 'after_repair');
  fd.append('description', 'New front brake pad installed');
  fd.append('file', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'after-brake.png');
  const upRes = await api(`/repair-jobs/${testJobCardId}/attachments`, {
    method: 'POST',
    token: mechanicToken,
    formData: fd,
  });
  assert.equal(upRes.status, 201);
  const attach = upRes.json.data.attachments[0];

  const unauthView = await api(attach.viewPath.replace('/api/v1', ''), { token: otherCustomerToken });
  assert.equal(unauthView.status, 403);
  const authView = await api(attach.viewPath.replace('/api/v1', ''), { token: customerToken, raw: true });
  assert.equal(authView.status, 200);

  // Generate invoice
  const invRes = await api(`/repair-jobs/${testJobCardId}/invoices`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { notes: 'Thank you for servicing with PartsBondhu!' },
  });
  assert.equal(invRes.status, 201);
  testInvoiceId = invRes.json.data.invoice.id;
  const totalAmount = Number(invRes.json.data.invoice.total_amount);
  assert.ok(totalAmount > 0);

  // Duplicate invoice blocked
  const dupInv = await api(`/repair-jobs/${testJobCardId}/invoices`, {
    method: 'POST',
    token: garageOwnerToken,
    body: {},
  });
  assert.equal(dupInv.status, 409);

  // Real PDFKit invoice generation & authorization check
  const pdfOther = await api(`/repair-invoices/${testInvoiceId}/pdf`, { token: otherCustomerToken });
  assert.equal(pdfOther.status, 403);
  const pdfOwner = await api(`/repair-invoices/${testInvoiceId}/pdf`, { token: customerToken, raw: true });
  assert.equal(pdfOwner.status, 200);
  assert.match(pdfOwner.headers.get('content-type') || '', /application\/pdf/);
  assert.equal(pdfOwner.buffer.slice(0, 4).toString('utf8'), '%PDF');

  // Security: forbidden PIN/OTP rejected
  const pinReject = await api(`/repair-invoices/${testInvoiceId}/payments`, {
    method: 'POST',
    token: customerToken,
    body: { paymentMethod: 'bkash', amount: totalAmount, accountNumber: '01711111111', pin: '12345' },
  });
  assert.equal(pinReject.status, 400);
  assert.equal(pinReject.json.code, 'FORBIDDEN_PAYMENT_FIELD');

  // Overpayment rejected
  const overpay = await api(`/repair-invoices/${testInvoiceId}/payments`, {
    method: 'POST',
    token: customerToken,
    body: { paymentMethod: 'bkash', amount: totalAmount + 500, accountNumber: '01711111111' },
  });
  assert.equal(overpay.status, 409);

  // Valid partial digital sandbox payment
  const half = Math.floor(totalAmount / 2);
  const txRef1 = `P6-BKASH-${ts}`;
  const pay1 = await api(`/repair-invoices/${testInvoiceId}/payments`, {
    method: 'POST',
    token: customerToken,
    body: { paymentMethod: 'bkash', amount: half, accountNumber: '01711223344', transactionReference: txRef1 },
  });
  assert.equal(pay1.status, 201);
  assert.equal(pay1.json.data.invoice.payment_status, 'partial');

  // Duplicate transaction reference blocked
  const dupRef = await api(`/repair-invoices/${testInvoiceId}/payments`, {
    method: 'POST',
    token: customerToken,
    body: { paymentMethod: 'bkash', amount: 10, transactionReference: txRef1 },
  });
  assert.equal(dupRef.status, 409);
  assert.equal(dupRef.json.code, 'DUPLICATE_PAYMENT_REFERENCE');

  // Pay remaining via cash counter recorded by garage owner -> closes job card
  const remaining = Number(pay1.json.data.invoice.amount_due);
  const pay2 = await api(`/repair-invoices/${testInvoiceId}/payments`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { paymentMethod: 'cash', amount: remaining, transactionReference: `P6-CASH-${ts}` },
  });
  assert.equal(pay2.status, 201);
  assert.equal(pay2.json.data.invoice.payment_status, 'paid');
  assert.equal(Number(pay2.json.data.invoice.amount_due), 0);
  assert.equal(pay2.json.data.invoice.jobCard.repair_status, 'closed');
});

test('P6-07: Warranties, Warranty Claims, Vehicle Repair History, Meku AI & Admin Oversight', async () => {
  // Issue warranty
  const warRes = await api(`/repair-jobs/${testJobCardId}/warranties`, {
    method: 'POST',
    token: garageOwnerToken,
    body: { warrantyType: 'combined', description: 'Front Brake Pad & Caliper Service Warranty', durationDays: 120 },
  });
  assert.equal(warRes.status, 201);
  testWarrantyId = warRes.json.data.warranty.id;

  // Customer submits claim
  const claimRes = await api(`/repair-warranties/${testWarrantyId}/claims`, {
    method: 'POST',
    token: customerToken,
    body: { issueDescription: 'Minor brake vibration above 60 km/h after 5 days' },
  });
  assert.equal(claimRes.status, 201);
  testClaimId = claimRes.json.data.claim.id;

  // Garage reviews claim cleanly
  const revRes = await api(`/repair-warranty-claims/${testClaimId}/review`, {
    method: 'PATCH',
    token: garageOwnerToken,
    body: { claimStatus: 'approved', resolutionNotes: 'Free caliper shim & pad reseat approved' },
  });
  assert.equal(revRes.status, 200);
  assert.equal(revRes.json.data.claim.claim_status, 'approved');

  // Vehicle repair history owned by customer; unrelated customer gets 403
  const histForbidden = await api(`/vehicles/${testVehicleId}/history`, { token: otherCustomerToken });
  assert.equal(histForbidden.status, 403);

  const histOk = await api(`/vehicles/${testVehicleId}/history`, { token: customerToken });
  assert.equal(histOk.status, 200);
  assert.equal(histOk.json.data.summary.totalRepairs, 1);
  assert.equal(histOk.json.data.repairs[0].id, testJobCardId);

  // Meku AI: unauthenticated private query must request sign-in without leaking DB data
  const aiAnon = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'What is my repair job card and invoice status?', language: 'en' },
  });
  assert.equal(aiAnon.status, 200);
  assert.equal(aiAnon.json.data.source, 'auth-required');

  // Meku AI: authenticated customer gets live DB-backed repair job & warranty summary
  const aiAuth = await api('/ai/chat', {
    method: 'POST',
    token: customerToken,
    body: { message: 'Check my repair job status, invoice and warranty', language: 'en' },
  });
  assert.equal(aiAuth.status, 200);
  assert.equal(aiAuth.json.data.source, 'mysql-database');
  assert.ok(aiAuth.json.data.repairContext?.jobs?.length >= 1);

  // Admin & Super Admin repair oversight APIs
  const admRes = await api('/admin/repairs/overview', { token: adminToken });
  assert.equal(admRes.status, 200);
  assert.ok(Number(admRes.json.data.jobSummary.total_jobs) >= 1);

  const supRes = await api('/super-admin/repairs/overview', { token: superAdminToken });
  assert.equal(supRes.status, 200);
  assert.ok(Number(supRes.json.data.invoiceSummary.total_invoices) >= 1);
});
