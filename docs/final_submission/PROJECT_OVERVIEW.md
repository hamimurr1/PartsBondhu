# PartsBondhu — Project Overview

## 1. Problem Statement
Car and motorcycle owners in Bangladesh face fragmented, opaque, and often untrustworthy workflows when maintaining vehicles:
- Spare-parts buyers rely on scattered physical hubs (e.g., Bangshal, Dholai Khal, Mirpur, Kadamtali) with limited visibility into OEM part numbers, vehicle compatibility, pricing, or live stock.
- Vehicle owners struggle to discover verified nearby garages and mechanics, compare service prices, or book reliable slots.
- Workshop repairs typically run on paper slips without structured diagnosis, pre-approved estimates, digital invoices, or linked warranty/repair history.
- Drivers experiencing roadside symptoms (overheating, won't start, brake noise, chain slack) lack accessible Bangla/Banglish safety-first automotive troubleshooting grounded in local parts and workshops.

## 2. Project Objectives
1. Deliver a unified, role-based automotive platform connecting **Customers, Merchants, Individual Sellers, Garage Owners, Mechanics, Admins, and Super Admins**.
2. Provide accurate vehicle compatibility checks across 10 standardized spare-part categories and common Bangladesh vehicles (cars, motorcycles, commercial vehicles, tractors).
3. Enable location-aware garage and mechanic discovery with interactive maps, GPS distance sorting, and transparent verification workflows.
4. Digitize the end-to-end service lifecycle: **Booking → Acceptance/Reschedule → Repair Job Card → Diagnosis → Parts/Labour → Estimate Approval → Invoice/PDF → Payment/Warranty → Vehicle History**.
5. Provide **Meku**, a practical bilingual Bangla/Banglish/English automotive troubleshooting and sequential voice assistant connected directly to live MariaDB inventory and workshops.
6. Ensure enterprise-grade governance via Super Admin Database Management CRM, strict RBAC, append-only immutable audit triggers, and verified SQL + uploads backups.

## 3. Scope & Bangladesh Context
- **Geographic Coverage:** Dhaka (`Mirpur`, `Mohammadpur`, `Dhanmondi`, `Uttara`, `Jatrabari`, `Gulistan`, `Mohakhali`, `Bangshal`, `Dholai Khal`), `Gazipur`, `Narayanganj`, `Narsingdi`, `Cumilla`, `Chattogram`, and `Sylhet`.
- **Currency & Language:** Bangladeshi Taka (`BDT / ৳`) pricing; English UI with bilingual Bangla/Banglish/English support in catalog labels and Meku AI.
- **Demo Data Honesty:** All seeded demonstration fixtures use deterministic `demo-bd-*` primary keys, `*.demo@partsbondhu.test` emails, and visible **DEMO / SAMPLE** badges. No fake records are represented as verified real-world businesses.

## 4. Proposed Solution Summary
PartsBondhu combines a responsive React/Vite web frontend with a layered Express REST API and a normalized 65-table MariaDB database. Rather than relying on hardcoded mockups or unverified third-party claims, every major workflow—discovery, cart/orders, bookings, repair job cards, PDF invoices, audit history, and Meku marketplace lookups—executes against live relational data, with external-key-gated services (SMTP, FCM, live payment/courier gateways, ML vision/cloud ASR) clearly separated and honestly reported.
