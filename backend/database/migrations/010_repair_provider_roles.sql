-- PartsBondhu Migration 010: Repair user roles truncated to '' by earlier re-runs of 004_phase4_super_admin.sql
-- Only repairs empty-string roles deterministically from foreign-key ownership in garages / mechanics.
SET NAMES utf8mb4;

UPDATE users u
INNER JOIN garages g ON g.owner_user_id = u.id
SET u.role = 'garage_owner'
WHERE u.role = '';

UPDATE users u
INNER JOIN mechanics m ON m.user_id = u.id
SET u.role = 'mechanic'
WHERE u.role = '';
