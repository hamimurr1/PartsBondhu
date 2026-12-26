# PartsBondhu — Bangladesh Realistic Demonstration Data Guide

All records seeded by `backend/database/seeds/bdDemoSeed.js` are **strictly labeled as DEMO / SAMPLE data** using deterministic `demo-bd-*` primary keys, `*.demo@partsbondhu.test` emails, synthetic demo phone numbers (`+880 1700-...`, `+880 1800-...`), and illustrative BDT pricing. The API explicitly exposes `isDemo: true` on demo garages and mechanics, and every discovery card and profile page displays a visible **DEMO / SAMPLE** badge.

> Real-world businesses and mechanics registered via `/register` remain separate, start in `draft`/`pending` status, and require admin/super-admin verification before appearing publicly.

---

## 1. Seeding & Safe Removal Commands

```powershell
# Navigate to backend workspace
cd C:\Users\Niloy\Downloads\PartsBondhu\backend

# Insert or idempotently update Bangladesh DEMO/SAMPLE data (non-destructive)
npm run seed:bd

# Safely remove ONLY demo-bd-* demonstration records without affecting existing users or real data
npm run seed:bd:clean
```

Running `npm run seed:bd` repeatedly uses `ON DUPLICATE KEY UPDATE` on deterministic `demo-bd-*` IDs and produces **zero duplicate records**.

---

## 2. Coverage Summary Across Bangladesh

### A. Demo Service Areas (`service_areas`)
- **Dhaka:** Mirpur 10 (`area-mirpur`), Mohakhali (`area-mohakhali`), Uttara (`area-uttara`), Bangshal (`area-bangshal`), Dholairkhal (`area-dholairkhal`), Mohammadpur (`demo-bd-area-mohammadpur`), Dhanmondi (`demo-bd-area-dhanmondi`), Jatrabari (`demo-bd-area-jatrabari`), Gulistan (`demo-bd-area-gulistan`)
- **Gazipur:** Board Bazar (`area-gazipur`)
- **Narayanganj:** Chashara (`demo-bd-area-narayanganj`)
- **Narsingdi:** Velanagar (`demo-bd-area-narsingdi`)
- **Cumilla:** Kandirpar (`demo-bd-area-cumilla`)
- **Chattogram:** Agrabad (`area-ctg-agrabad`)
- **Sylhet:** Amberkhana (`area-sylhet-amb`)

### B. Garages (`14` Total: `12` `demo-bd-*` + `2` Phase 5 seeds; `13` Approved & Active, `1` Pending Review)
1. **Rahman Auto Care** — Mohammadpur, Dhaka (`23.7662, 90.3589`, `approved`, `isDemo: true`)
2. **Narsingdi Motor Works** — Velanagar, Narsingdi (`23.9209, 90.7176`, `approved`, `isDemo: true`)
3. **Dhaka Car Clinic** — Dhanmondi, Dhaka (`23.7461, 90.3742`, `approved`, `isDemo: true`)
4. **Al-Amin Auto Engineering** — Chashara, Narayanganj (`23.6238, 90.4996`, `approved`, `isDemo: true`)
5. **M/S Karim Automobile** — Dholai Khal, Dhaka (`23.7042, 90.4227`, `approved`, `isDemo: true`)
6. **Bhai Bhai Auto Service** — Jatrabari, Dhaka (`23.7104, 90.4348`, `approved`, `isDemo: true`)
7. **Modern Motor Workshop** — Agrabad, Chattogram (`22.3264, 91.8124`, `approved`, `isDemo: true`)
8. **Uttara Hybrid Care [DEMO]** — Uttara, Dhaka (`23.8728, 90.3984`, `approved`, `isDemo: true`)
9. **Gazipur Highway Workshop [DEMO]** — Board Bazar, Gazipur (`23.9462, 90.3821`, `approved`, `isDemo: true`) — *includes cooling/radiator diagnostic service*
10. **Gulistan Express Auto Works [DEMO]** — Gulistan, Dhaka (`23.7259, 90.4119`, `approved`, `isDemo: true`) — *motorcycle chain/brake + express sedan oil services*
11. **Cumilla Highway Auto Care [DEMO]** — Kandirpar, Cumilla (`23.4618, 91.1846`, `approved`, `isDemo: true`) — *AC/battery + highway breakdown services*
12. **Cumilla Mainline Motors [DEMO]** — Kandirpar, Cumilla (`23.4607, 91.1809`, `pending`, `isDemo: true`) — *kept in admin verification queue*
13. **Apex Moto & Auto Precision Garage** — Mirpur 10, Dhaka (`23.8069, 90.3687`, `approved`, Phase 5 seed)
14. **Tejgaon Hybrid & Diesel Works** — Mohakhali, Dhaka (`23.7765, 90.4022`, `approved`, Phase 5 seed)

### C. Mechanics (`18` Total: `16` `demo-bd-*` + `2` Phase 5 seeds; `17` Approved & Active, `1` Pending Review)
1. **Md. Rakib Hossain** — Mohammadpur, Dhaka (`Rahman Auto Care`)
2. **Md. Hasan Mahmud** — Dhanmondi, Dhaka (`Dhaka Car Clinic`)
3. **Abdul Karim** — Dholai Khal, Dhaka (`M/S Karim Automobile`)
4. **Md. Sohel Rana** — Velanagar, Narsingdi (`Narsingdi Motor Works`)
5. **Arif Hossain** — Chashara, Narayanganj (`Al-Amin Auto Engineering`)
6. **Md. Tanvir Ahmed** — Agrabad, Chattogram (`Modern Motor Workshop`)
7. **Md. Shakil Ahmed** — Uttara, Dhaka (`Independent / Mobile`)
8. **Md. Mehedi Hasan** — Jatrabari, Dhaka (`pending` verification fixture)
9. **Md. Nazmul Islam** — Mirpur 10, Dhaka (`Apex Moto & Auto Precision Garage`)
10. **Md. Faruk Hossain** — Gulistan, Dhaka (`Gulistan Express Auto Works [DEMO]`)
11. **Rubel Mia** — Gulistan, Dhaka (`Independent / Mobile`)
12. **Md. Sajib Ahmed** — Board Bazar, Gazipur (`Gazipur Highway Workshop [DEMO]`)
13. **Md. Imran Hossain** — Kandirpar, Cumilla (`Cumilla Highway Auto Care [DEMO]`)
14. **Kamrul Islam** — Mohammadpur, Dhaka (`Independent / Mobile`)
15. **Shahin Babu** — Dhanmondi, Dhaka (`Dhaka Car Clinic`)
16. **Javed Ahmed** — Velanagar, Narsingdi (`Narsingdi Motor Works`)
17. **Ustad Abdul Karim** — Mirpur 10, Dhaka (Phase 5 seed)
18. **Tanvir Ahmed EFI** — Mohakhali, Dhaka (Phase 5 seed)

### D. Spare Parts (`23` `demo-bd-*` + `12` base), Vehicles (`10` `demo-bd-*`), Bookings & Repairs
All 10 automotive spare-part categories, 5 demo merchants, 10 BD vehicle models (`Toyota Axio/Corolla/Premio/Allion/Hiace`, `Honda Vezel/Civic/Grace`, `Nissan X-Trail`, `Suzuki Swift`), connected Phase 5–6 bookings, repair job cards (`PB-JC-BD201`, `PB-JC-BD202`), estimates, unpaid demo invoice (`PB-INV-BD202`), warranty, and review remain preserved identically.
