-- Add current balances to older loan tables. Existing balances default to
-- original principal and can be adjusted in the Loans page if payments exist.

BEGIN;

ALTER TABLE public.loans
    ADD COLUMN IF NOT EXISTS outstanding_balance BIGINT;

UPDATE public.loans
SET outstanding_balance = principal_amount
WHERE outstanding_balance IS NULL;

ALTER TABLE public.loans
    ALTER COLUMN outstanding_balance SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'loans_outstanding_balance_check'
            AND conrelid = 'public.loans'::regclass
    ) THEN
        ALTER TABLE public.loans
            ADD CONSTRAINT loans_outstanding_balance_check
            CHECK (outstanding_balance >= 0);
    END IF;
END
$$;

COMMIT;
