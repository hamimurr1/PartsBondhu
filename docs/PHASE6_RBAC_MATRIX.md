# PartsBondhu Phase 6 — RBAC & Data Access Matrix

| Capability / Resource | Customer | Garage Owner | Assigned Mechanic | Unassigned Mechanic | Admin | Super Admin | Unauthenticated |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create Job Card from Booking | Deny (403) | Own Garage (201) | Assigned Booking | Deny (403) | Allow | Allow | Deny (401) |
| View Job Card & Invoice Detail | Own Only | Own Garage Only | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Update Diagnosis & Inspection | Deny (403) | Own Garage | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Advance Repair Stages (`in_progress`..`invoiced`) | Deny (403) | Own Garage | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Add Parts / Labour / Estimates | Deny (403) | Own Garage | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Approve / Reject / Clarify Estimate | **Own Customer Only** | **Deny (403)** | **Deny (403)** | Deny (403) | Allow | Allow | Deny (401) |
| Generate Invoice & Issue Warranty | Deny (403) | Own Garage | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Download Repair Invoice PDF | Own Only | Own Garage | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Stream Private Inspection Attachment | Own Only | Own Garage | Assigned Only | Deny (403) | Allow | Allow | Deny (401) |
| Record Digital / COD Payment | Own Invoice | Own Garage (incl. Cash) | Deny (403) | Deny (403) | Allow | Allow | Deny (401) |
| Verify Pending COD Payment | Deny (403) | Own Garage | Deny (403) | Deny (403) | Allow | Allow | Deny (401) |
| Submit Warranty Claim | Own Warranty Only | Deny (403) | Deny (403) | Deny (403) | Allow | Allow | Deny (401) |
| Review Warranty Claim | Deny (403) | Own Garage | Deny (403) | Deny (403) | Allow | Allow | Deny (401) |
| View Vehicle Repair History | **Own Vehicle Only** | Deny (403) | Deny (403) | Deny (403) | Allow | Allow | Deny (401) |
| Repair & Billing Oversight KPIs | Deny (403) | Own Garage Analytics | Deny (403) | Deny (403) | Allow (`/admin`) | Allow (`/super-admin`) | Deny (401) |
