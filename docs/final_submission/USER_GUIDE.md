# PartsBondhu — User Guide (All Roles)

## 1. Customer Workflow
1. **Find Spare Parts:** Visit `/marketplace` or `/categories`, filter by machine type, brand, model, category, condition, or price. Check the **Vehicle Compatibility** table on `/product/:id` before adding to cart.
2. **Checkout & Order Tracking:** Open `/cart` → `/checkout`, enter delivery details, place an order (COD or sandbox digital payment), and track status in `/customer-dashboard?tab=orders`.
3. **Discover Garages & Mechanics:** Visit `/garages` or `/mechanics`. Use the **Garages / Mechanics** tabs, **Map + List / List / Map** view toggle, location/specialty filters, or **Use My Current Location** (GPS distance sort). Records marked **DEMO / SAMPLE** are demonstration fixtures.
4. **Book a Service:** Click **Book Service** on a garage/mechanic card → choose saved or manual vehicle, date, time slot, problem description, and optional photos. Track reschedules in `/customer-dashboard?tab=bookings`.
5. **Approve Estimates, Invoices & History:** Open `/customer-dashboard?tab=repairs` to approve/reject estimates, download PDF invoices, view warranties, and inspect `/vehicles/:vehicleId/history`.
6. **Ask Meku AI:** Visit `/ai-assistant` (or click the floating Meku pill). Type or speak in Bangla, Banglish, or English about vehicle symptoms, parts compatibility, or nearby garages. Use **Play / Replay / Stop** and **Mic** controls for sequential voice conversation.

## 2. Merchant / Individual Seller Workflow
- Sign in to `/merchant-dashboard` (or `/seller-dashboard`) to manage product listings, pricing, stock quantities, order fulfillment statuses, rare-parts quotes, and demand analytics.

## 3. Garage Owner Workflow
1. Open `/garage-dashboard` to complete your garage profile, upload logo/cover media, submit private trade-license verification documents, configure services & BDT pricing, and invite mechanics.
2. Under **Service Bookings**: **Accept**, **Confirm Slot**, **Propose New Time**, **Reject**, assign a team mechanic, and click **Create Job Card** directly on any accepted/confirmed/in-progress booking (or switch to **Job Cards & Invoices**).
3. Inside `/repair-jobs/:id`: enter diagnosis/inspection notes, add tasks, parts (or order required parts from the PartsBondhu marketplace), labour charges, create/send customer estimates, update status, generate PDF invoices, record payments, and issue warranties.

## 4. Mechanic Workflow
- Open `/mechanic-dashboard` to maintain skills, base fees, weekly availability schedule, verification certificates, respond to garage team invitations, manage assigned bookings, and create/update authorized repair job cards directly.

## 5. Super Admin Workflow
- Sign in at `/login` with a `super_admin` account and navigate to `/super-admin`.
- If `must_change_password` is enabled on first login, the password-change modal blocks write mutations until a strong new password is set.
- Manage **All Records**, **Products** (including JPG/JPEG image replacement & compatibility editor), **Garages**, **Mechanics**, **Users**, **Merchants**, **Bookings**, and **Orders** via record cards.
- Review permanent, append-only diffs under **Audit History** (cannot be edited or deleted via UI, REST, or SQL).
- Trigger verified **SQL + uploads** backups and review DB health under **Platform Operations**.
