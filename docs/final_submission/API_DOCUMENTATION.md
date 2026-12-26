# PartsBondhu — REST API Documentation (`/api/v1`)

Base URL (local): `http://localhost:5000/api/v1`  
Authentication: `Authorization: Bearer <JWT>` (for protected endpoints).

## 1. Health & Authentication
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Express + MariaDB connectivity check |
| `POST` | `/auth/register` | Public | Register `customer`, `merchant`, `individual_seller`, `garage_owner`, `mechanic` |
| `POST` | `/auth/login` | Public | Authenticate via email or phone; returns JWT + user profile |
| `GET` | `/auth/me` | Authenticated | Current authenticated user |
| `POST` | `/auth/change-password` | Authenticated | Rotate password (clears `must_change_password` flag) |
| `POST` | `/auth/forgot-password` / `/reset-password` | Public | Password reset token lifecycle (dev preview mode without SMTP) |

## 2. Marketplace, Cart, Checkout & Orders
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/products`, `/products/:id` | Public | Search, filter (`brand`, `subsystem`, `condition`, price, stock), pagination |
| `GET` | `/categories`, `/machines`, `/brands`, `/models` | Public | Automotive taxonomy & 10 spare-part categories |
| `GET` / `POST` / `PATCH` / `DELETE` | `/cart`, `/cart/items`, `/cart/items/:itemId` | Authenticated | Server-validated cart with stock enforcement |
| `POST` | `/checkout/validate` | Authenticated | Server-side totals, stock & shipping fee verification |
| `POST` / `GET` | `/orders`, `/orders/:id` | Authenticated | Transactional order placement & tracking |
| `POST` | `/payments/initiate`, `/payments/verify` | Authenticated | COD / sandbox payment ledger |
| `GET` | `/shops`, `/shops/:shopId` | Public | Distance-sorted merchant discovery |
| `GET` / `POST` / `PATCH` | `/rare-parts/requests`, `.../offers` | Auth/Merchant | Rare parts sourcing network |

## 3. Garage & Mechanic Service Network + Bookings
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/service-network/meta` | Public | Service areas, service categories, vehicle categories, brands |
| `GET` | `/garages`, `/garages/:id` | Public | Verified active garages (`isDemo`, `priceRange`, GPS distance sort) |
| `GET` | `/mechanics`, `/mechanics/:id` | Public | Verified active mechanics (`isDemo`, `associatedGarage`, GPS distance sort) |
| `GET` / `POST` / `PATCH` | `/garage/profile`, `/garage/services`, `/garage/media`, `/garage/documents`, `/garage/team/invite` | `garage_owner` | Garage workspace management |
| `GET` / `POST` / `PATCH` / `PUT` | `/mechanic/profile`, `/mechanic/skills`, `/mechanic/availability`, `/mechanic/invitations/:id` | `mechanic` | Mechanic workspace management |
| `GET` / `POST` / `PATCH` / `DELETE` | `/vehicles`, `/vehicles/:id` | Authenticated | Customer saved vehicles |
| `POST` / `GET` / `PATCH` | `/service-bookings`, `/service-bookings/:id/status` | Auth/Provider | Booking creation, accept/reject, reschedule proposal, conflict guards |
| `GET` | `/service-network/documents/:kind/:docId` | Owner / Admin | Authorized streaming of private verification documents |

## 4. Repair Job Cards, Estimates, Invoices & Warranties
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `POST` | `/repair-jobs` | `garage_owner`, `mechanic`, Admin | Create digital job card from accepted/confirmed booking |
| `GET` | `/repair-jobs`, `/repair-jobs/:id` | Authorized participant | List/detail job card, tasks, parts, labour, estimates, history |
| `PATCH` | `/repair-jobs/:id/diagnosis`, `/status` | Provider / Admin | Update diagnosis or transition repair lifecycle |
| `POST` | `/repair-jobs/:id/parts`, `/parts/order`, `/labour` | Provider / Admin | Record parts, order via marketplace, add labour |
| `POST` | `/repair-jobs/:id/estimates`, `/repair-estimates/:id/send` | Provider / Admin | Create/revise and send estimate to customer |
| `POST` | `/repair-estimates/:id/respond` | Customer | Approve or reject estimate |
| `POST` / `GET` | `/repair-jobs/:id/invoices`, `/repair-invoices/:id/pdf` | Authorized participant | Generate invoice & stream PDFKit invoice |
| `POST` | `/repair-invoices/:id/payments` | Authorized participant | Record cash/sandbox payment |
| `POST` / `GET` | `/repair-jobs/:id/warranties`, `/repair-warranties`, `/claims` | Authorized participant | Warranty issuance & claim review |
| `GET` | `/vehicles/:vehicleId/history` | Owner / Admin | Full vehicle maintenance & repair history |

## 5. Meku AI & Neural Voice TTS
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/ai/capabilities` | Public | NLU version, KB topic count (`38`), voice provider, vision status |
| `POST` | `/ai/chat` | Optional Auth | Bilingual troubleshooting KB, follow-ups, live MySQL grounding, repair status (auth only) |
| `GET` | `/ai/compatibility` | Public | Verified vehicle-part fitment lookup |
| `POST` | `/ai/vision-identify` | Public | Secure image upload (demo response pending external ML vision key) |
| `GET` | `/ai/tts/voices` | Public | Male neural voice metadata (`bn-BD-PradeepNeural`, `en-IN-PrabhatNeural`) |
| `POST` | `/ai/tts` | Public | Synthesize `audio/mpeg` spoken response |

## 6. Super Admin Database Management, Backups & Immutable Audit History
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/super-admin/db/meta`, `/db/all` | `super_admin` | Metadata & cross-entity search summary |
| `GET` / `PATCH` | `/super-admin/products`, `/garages`, `/mechanics`, `/merchants`, `/users` | `super_admin` | Filtered CRM pagination, field edits & JPG/JPEG uploads (locked when `must_change_password=1`) |
| `GET` | `/super-admin/audit-logs` | `super_admin` | Filterable append-only audit trail (`PUT`/`PATCH`/`DELETE` strictly return `403`) |
| `GET` / `POST` | `/super-admin/database/health`, `/tables`, `/backups`, `/restore` | `super_admin` | DB health, SHA-256 SQL + uploads snapshot backup, confirmed restore |
