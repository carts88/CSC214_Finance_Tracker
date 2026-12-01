-- Adds recurrence support to existing incomes and expenses tables.
-- Apply db/migrations/002a_recurring_enum.sql first and let it commit.

BEGIN;

ALTER TABLE public.incomes
    ADD COLUMN IF NOT EXISTS frequency recurrence_frequency NOT NULL DEFAULT 'never',
    ADD COLUMN IF NOT EXISTS end_date DATE;

ALTER TABLE public.expenses
    ADD COLUMN IF NOT EXISTS frequency recurrence_frequency NOT NULL DEFAULT 'never',
    ADD COLUMN IF NOT EXISTS end_date DATE;

UPDATE public.incomes SET frequency = 'never' WHERE frequency IS NULL;
UPDATE public.expenses SET frequency = 'never' WHERE frequency IS NULL;

ALTER TABLE public.incomes
    ALTER COLUMN frequency SET DEFAULT 'never',
    ALTER COLUMN frequency SET NOT NULL;

ALTER TABLE public.expenses
    ALTER COLUMN frequency SET DEFAULT 'never',
    ALTER COLUMN frequency SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'incomes_recurrence_dates_check'
            AND conrelid = 'public.incomes'::regclass
    ) THEN
        ALTER TABLE public.incomes
            ADD CONSTRAINT incomes_recurrence_dates_check
            CHECK (end_date IS NULL OR (frequency <> 'never' AND end_date >= occurred_on));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'expenses_recurrence_dates_check'
            AND conrelid = 'public.expenses'::regclass
    ) THEN
        ALTER TABLE public.expenses
            ADD CONSTRAINT expenses_recurrence_dates_check
            CHECK (end_date IS NULL OR (frequency <> 'never' AND end_date >= occurred_on));
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS incomes_account_date_idx ON public.incomes (account_id, occurred_on);
CREATE INDEX IF NOT EXISTS expenses_account_date_idx ON public.expenses (account_id, occurred_on);

CREATE OR REPLACE FUNCTION public.recurrence_step(f recurrence_frequency)
RETURNS INTERVAL
LANGUAGE SQL
IMMUTABLE
PARALLEL SAFE
AS $function$
    SELECT CASE f
        WHEN 'daily'          THEN interval '1 day'
        WHEN 'weekly'         THEN interval '1 week'
        WHEN 'biweekly'       THEN interval '2 weeks'
        WHEN 'monthly'        THEN interval '1 month'
        WHEN 'every_2_months' THEN interval '2 months'
        WHEN 'every_3_months' THEN interval '3 months'
        WHEN 'every_4_months' THEN interval '4 months'
        WHEN 'every_6_months' THEN interval '6 months'
        WHEN 'yearly'         THEN interval '1 year'
    END
$function$;

CREATE OR REPLACE FUNCTION public.recurrence_min_days(f recurrence_frequency)
RETURNS INTEGER
LANGUAGE SQL
IMMUTABLE
PARALLEL SAFE
AS $function$
    SELECT CASE f
        WHEN 'daily'          THEN 1
        WHEN 'weekly'         THEN 7
        WHEN 'biweekly'       THEN 14
        WHEN 'monthly'        THEN 28
        WHEN 'every_2_months' THEN 56
        WHEN 'every_3_months' THEN 84
        WHEN 'every_4_months' THEN 112
        WHEN 'every_6_months' THEN 168
        WHEN 'yearly'         THEN 365
    END
$function$;

COMMIT;
