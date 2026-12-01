-- Extend the enum created by db/init.sql before applying
-- db/migrations/002b_recurring.sql.
-- Keep this migration separate so the new enum labels are committed before
-- they are used as column defaults.

BEGIN;

ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'never';
ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'daily';
ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'biweekly';
ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'every_2_months';
ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'every_3_months';
ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'every_4_months';
ALTER TYPE recurrence_frequency ADD VALUE IF NOT EXISTS 'every_6_months';

COMMIT;
