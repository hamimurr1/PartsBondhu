# PartsBondhu Phase 6 — REST API Specification

Base Prefix: `/api/v1` | All routes require `Authorization: Bearer <jwt>`.

## 1. Digital Job Cards & Workflow
| Method & Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- |
| `GET /repair-jobs` | Customer, Garage Owner, Mechanic, Admin, Super Admin | Role-scoped list of accessible job cards |
| `POST /repair-jobs` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Creates 1:1 job card from accepted/confirmed booking (`409 DUPLICATE_JOB_CARD` if exists) |
| `GET /repair-jobs/:id` | Owning Customer, Garage Owner, Assigned Mechanic, Admin, Super Admin | Full job card detail with tasks, parts, labour, estimates, invoice, warranties, attachments |
| `PATCH /repair-jobs/:id/diagnosis` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Updates diagnosis, inspection checklist, recommendations & diagnostic fee authorization |
| `PATCH /repair-jobs/:id/status` | Authorized Providers / Customer (`cancelled` pre-work only) | Advances state machine (`created` -> `closed`); blocks `in_progress` without estimate approval |
| `POST /repair-jobs/:id/tasks` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Adds granular workshop task |
| `PATCH /repair-jobs/:id/tasks/:taskId` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Updates task status and automatically stamps `started_at` / `completed_at` |
| `DELETE /repair-jobs/:id/tasks/:taskId` | Garage Owner, Admin, Super Admin | Removes task row |
| `POST /repair-jobs/:id/attachments` | Customer, Garage Owner, Assigned Mechanic, Admin, Super Admin | Uploads validated PNG/JPEG/WebP/PDF attachment to `private_uploads/repair-attachments` |
| `GET /repair-jobs/attachments/:attachmentId/file` | Authorized Job Card Participants Only | Streams private file securely (blocks unauthorized actors with `403`) |

## 2. Parts Procurement & Labour Charges
| Method & Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- |
| `POST /repair-jobs/:id/parts` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Adds catalog part (authoritative price, no stock cut), external part, or customer-supplied part |
| `PATCH /repair-jobs/:id/parts/:partRowId` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Updates arrival status (`estimated`, `order_requested`, `ordered`, `arrived`, `installed`) |
| `DELETE /repair-jobs/:id/parts/:partRowId` | Authorized Provider / Admin | Deletes un-ordered part row (blocks deletion after marketplace order linked) |
| `POST /repair-jobs/:id/parts/order` | Authorized Customer, Provider, Admin | Places real Phase 2 marketplace order (`createOrderForUser`), deducts stock once, prevents duplicates (`409`) |
| `POST /repair-jobs/:id/labour` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Records labour hours × rate (server total calculation) |
| `DELETE /repair-jobs/:id/labour/:labourId` | Authorized Provider / Admin | Removes labour charge row |

## 3. Estimates & Approval Revisions
| Method & Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- |
| `POST /repair-jobs/:id/estimates` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Supersedes prior pending drafts and creates server-calculated estimate revision |
| `GET /repair-estimates/:id` | Authorized Job Card Participants | Read-only estimate lookup (never mutates approval state) |
| `POST /repair-estimates/:id/send` | Authorized Provider / Admin | Dispatches draft estimate to customer for approval (`estimate_pending`) |
| `POST /repair-estimates/:id/respond` | Owning Customer (or Admin) | Records `approve`, `reject` (reason required), or `clarify` (note required) |

## 4. Digital Invoices, PDFKit & Payments
| Method & Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- |
| `POST /repair-jobs/:id/invoices` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Issues 1:1 authoritative invoice (`409 INVOICE_ALREADY_EXISTS` if duplicated) |
| `GET /repair-invoices` | Role-scoped Authenticated Users | Lists accessible digital invoices |
| `GET /repair-invoices/:id` | Authorized Participants | Invoice header, line items & payment ledger |
| `GET /repair-invoices/:id/pdf` | Authorized Participants | Streams server-rendered PDFKit `application/pdf` attachment (`403` for unauthorized callers) |
| `POST /repair-invoices/:id/payments` | Customer / Garage Owner / Admin | Records cash/COD/sandbox payment; rejects PIN/OTP/CVV (`400`), overpayment (`409`), duplicate ref (`409`) |
| `PATCH /repair-payments/:paymentId/verify` | Garage Owner, Admin, Super Admin | Verifies pending COD payment and settles invoice/closes job card if balance reaches zero |

## 5. Warranties, Vehicle History & Admin Oversight
| Method & Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- |
| `POST /repair-jobs/:id/warranties` | Garage Owner, Assigned Mechanic, Admin, Super Admin | Issues spare-part, workmanship, or combined warranty certificate |
| `GET /repair-warranties` | Role-scoped Authenticated Users | Lists active/expiring/claimed warranties and claim history |
| `POST /repair-warranties/:id/claims` | Owning Customer (or Admin) | Submits warranty claim on active non-expired warranty |
| `PATCH /repair-warranty-claims/:claimId/review` | Garage Owner, Admin, Super Admin | Reviews/approves/rejects/resolves warranty claim |
| `GET /vehicles/:vehicleId/history` | Owning Vehicle Customer, Admin, Super Admin | Full chronological repair logbook for a specific vehicle (`403` for non-owners) |
| `GET /repair-analytics/garage` | Garage Owner, Admin, Super Admin | Workshop active jobs, completed jobs, revenue collected & open claims |
| `GET /admin/repairs/overview` | Admin, Super Admin | Platform-wide job cards, billing totals & warranty claims |
| `GET /super-admin/repairs/overview` | Super Admin | Super Admin command center repair & billing oversight |
