# PartsBondhu Phase 6 — Repair Job Lifecycle & Financial Workflow

## Repair Job Card State Machine

```
[Service Booking (accepted / confirmed)]
        │ (POST /repair-jobs — strictly 1:1 unique booking_id)
        ▼
    [created] ──► [inspection] ──► [diagnosis] ──► [estimate_pending]
                                                           │
            ┌──────────────────────────────────────────────┘
            │ (Customer approves estimate OR diagnostic_fee_authorized = 1)
            ▼
       [approved] ──► [in_progress] ──► [quality_check] ──► [completed]
                                                                  │
                                                                  ▼
                                                             [invoiced]
                                                                  │ (Invoice balance paid in full)
                                                                  ▼
                                                               [closed]
```

*Any pre-work state (`created`..`approved`) may transition to `cancelled` with a persisted reason; active/completed/closed states block customer self-cancellation.*

## Critical Business & Security Invariants

1. **No Premature Stock Deduction:** Adding catalog parts to `repair_job_parts` snapshots catalog pricing for estimation without touching `inventory.stock_quantity`. Inventory is deducted atomically only when `POST /repair-jobs/:id/parts/order` invokes Phase 2 `createOrderForUser` inside a MySQL transaction, linking `marketplace_order_id` and `marketplace_order_item_id`. Re-ordering returns `409 PART_ALREADY_ORDERED`.
2. **Customer Estimate Consent Gate:** Garages and mechanics cannot transition a job card to `in_progress` unless the latest non-superseded estimate is explicitly approved by the owning customer (`approval_status = 'approved'`) or `diagnostic_fee_authorized` is flagged. Opening/viewing an estimate (`GET`) never alters approval state. Garages receive `403 FORBIDDEN` if attempting to approve on the customer's behalf.
3. **Payment Integrity:** Sensitive card/wallet secrets (`pin`, `otp`, `cvv`, `mpin`) are strictly rejected (`400 FORBIDDEN_PAYMENT_FIELD`). `FOR UPDATE` row locking prevents concurrent overpayment (`409 OVERPAYMENT_NOT_ALLOWED`) and duplicate `transaction_reference` replay (`409 DUPLICATE_PAYMENT_REFERENCE`). Full settlement automatically moves `repair_job_cards.repair_status` to `closed`.
4. **Meku AI Privacy Grounding:** Unauthenticated visitors asking private repair/invoice/warranty questions receive an `auth-required` prompt; authenticated users query strictly `WHERE rjc.customer_id = req.user.id` against live MariaDB tables with zero fabricated data.
