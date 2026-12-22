# PartsBondhu — Phase 5 REST API Reference

**Base URL:** `/api/v1`

---

## 1. Public Service Network & Geo Discovery

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/service-network/meta` | Public | Returns Bangladesh `serviceAreas`, `serviceCategories`, `machineCategories`, and `brands` |
| `GET` | `/garages` | Public | Search approved garages (`lat`, `lng`, `city`, `area`, `serviceCategory`, `vehicleCategory`, `brand`, `availableOnly`, `sort=distance\|rating\|newest`) |
| `GET` | `/garages/:id` | Public / Optional Owner | Full verified garage detail, services, active team, and published reviews (draft/pending/suspended return `404` publicly) |
| `GET` | `/mechanics` | Public | Search approved mechanics (`lat`, `lng`, `city`, `area`, `specialty`, `vehicleCategory`, `brand`, `availableOnly`, `independentOnly`, `sort=distance\|rating\|experience`) |
| `GET` | `/mechanics/:id` | Public / Optional Owner | Full verified mechanic profile, skills, weekly availability, affiliated garages, and published reviews |

---

## 2. Garage Owner Workspace (`/api/v1/garage`) — `garage_owner` only

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/garage/profile` | Own garage profile, verification status/notes, services, team roster, and private verification doc links |
| `POST` / `PATCH` | `/garage/profile` | Register or update garage (`submitForReview: true` transitions `draft`/`rejected` → `pending`) |
| `POST` | `/garage/media` | Multipart upload for `logo` and/or `cover` (JPG/PNG/WebP, magic-byte verified) |
| `POST` | `/garage/documents` | Private verification document upload (`trade_license`, `tin_certificate`, `owner_nid`, `workshop_photo`, JPG/PNG/WebP/PDF) |
| `POST` | `/garage/services` | Add service (`fixed`, `starting_from`, or `quotation`) |
| `PATCH` / `DELETE` | `/garage/services/:serviceId` | Update availability/price or delete service |
| `GET` | `/garage/team` | List active & invited garage mechanics |
| `POST` | `/garage/team/invite` | Invite existing mechanic (`mode: 'invite'`) OR register & invite a new mechanic (`mode: 'register'`) |
| `PATCH` | `/garage/team/:membershipId/remove` | Remove mechanic from garage roster |
| `GET` | `/garage/bookings` | List bookings belonging to owned garage |

---

## 3. Mechanic Workspace (`/api/v1/mechanic`) — `mechanic` only

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/mechanic/profile` | Own mechanic profile, skills, schedule, garage invitations & private docs |
| `POST` / `PATCH` | `/mechanic/profile` | Create/update profile, experience, GPS, supported categories/brands (`submitForReview: true` → `pending`) |
| `POST` | `/mechanic/photo` | Upload mechanic profile photo |
| `POST` / `PATCH` / `DELETE` | `/mechanic/skills(/:skillId)` | Manage specialized skills & rates (`fixed`, `hourly`, `quotation`) |
| `PUT` | `/mechanic/availability` | Update 7-day weekly availability slots |
| `POST` | `/mechanic/documents` | Upload private NID / technical certificate |
| `GET` | `/mechanic/invitations` | List garage invitations |
| `PATCH` | `/mechanic/invitations/:membershipId` | Respond with `{ decision: 'accept' \| 'reject' }` |
| `GET` | `/mechanic/bookings` | List direct or garage-assigned bookings |

---

## 4. Saved Vehicles, Service Bookings & Private Document Access

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/vehicles` | Authenticated | List or save customer vehicle |
| `PATCH` / `DELETE` | `/vehicles/:id` | Vehicle Owner | Edit or remove saved vehicle |
| `GET` / `POST` | `/service-bookings` | Authenticated | List own bookings or submit booking request (`photos[]` up to 4 images; conflict-checked via MySQL lock) |
| `GET` | `/service-bookings/:id` | Customer / Assigned Provider / Admin | View booking detail and full `service_booking_status_history` |
| `PATCH` | `/service-bookings/:id/status` | Role-Checked Actor | Enforce valid booking state transitions (`pending`, `accepted`, `rejected`, `reschedule_requested`, `confirmed`, `in_progress`, `completed`, `cancelled`), assign mechanic, and trigger notifications |
| `POST` | `/service-bookings/:id/review` | Booking Customer | Submit 1–5★ review strictly after `completed`, recalculating provider ratings |
| `GET` | `/service-network/documents/:kind/:docId` | Owning Provider or `admin`/`super_admin` | Stream private verification document (`403` to all other users) |

---

## 5. Admin & Super Admin Provider Verification

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/providers` · `/super-admin/providers` | `admin`, `super_admin` | Filter all garages & mechanics with private document metadata |
| `PATCH` | `/(admin\|super-admin)/providers/garages/:id/verification` | `admin`, `super_admin` | Set garage `approved`, `rejected`, `suspended`, or `pending` + send notification |
| `PATCH` | `/(admin\|super-admin)/providers/mechanics/:id/verification` | `admin`, `super_admin` | Set mechanic `approved`, `rejected`, `suspended`, or `pending` + send notification |
| `PATCH` | `/(admin\|super-admin)/providers/documents/:kind/:docId` | `admin`, `super_admin` | Mark verification document `verified` or `rejected` |
| `GET` | `/(admin\|super-admin)/service-bookings` | `admin`, `super_admin` | Monitor all service bookings platform-wide |
