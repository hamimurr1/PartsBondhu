# PartsBondhu — Role-Based Access Control (RBAC) Matrix (Phases 1–5)

| Capability / Resource | `customer` | `merchant` | `individual_seller` | `garage_owner` | `mechanic` | `admin` | `super_admin` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Browse Marketplace, Shops, Verified Garages & Mechanics | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Public Registration (`POST /auth/register`, starts unverified for providers) | ✓ | ✓ | ✓ | ✓ | ✓ | ✕ (`403`) | ✕ (`403`) |
| Profile, Avatar & Password Management (`/profile`, `/auth/change-password`) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Marketplace Cart, Wishlist, Addresses & Part Orders | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Customer Saved Vehicles (`/vehicles`) & Service Bookings (`/service-bookings`) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Confirm Proposed Reschedule / Cancel Own Booking / Review Completed Service | ✓ | ✕ | ✕ | ✕ | ✕ | ✓ | ✓ |
| Merchant Store & Inventory Management (`/merchant/*`) | ✕ (`403`) | ✓ (Own) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ | ✓ |
| Individual Used Parts Listings (`/seller/*`) | ✕ (`403`) | ✕ (`403`) | ✓ (Own) | ✕ (`403`) | ✕ (`403`) | ✓ | ✓ |
| Register/Edit Garage Profile, Services & Media (`/garage/*`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ (Own) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) |
| Invite / Register Garage Mechanics & Assign Bookings (`/garage/team/*`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ (Own) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) |
| Mechanic Profile, Skills, Availability & Invitation Consent (`/mechanic/*`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ (Own) | ✕ (`403`) | ✕ (`403`) |
| View Private Garage/Mechanic Verification Docs (`/service-network/documents/*`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ (Own Only) | ✓ (Own Only) | ✓ | ✓ |
| Verify/Approve/Suspend Garages, Mechanics, Merchants, Products (`/admin/*`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ | ✓ |
| Super Admin Command Center, Backups, DB Health & System Settings (`/super-admin/*`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✕ (`403`) | ✓ |
