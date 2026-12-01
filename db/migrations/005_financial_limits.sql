-- Ensure the existing debt and subscription tables are present and enforce
-- the project record limits for writes from every client.

BEGIN;

ALTER TABLE public.finance_accounts
    ADD COLUMN IF NOT EXISTS opening_cash_balance BIGINT NOT NULL DEFAULT 0
        CHECK (opening_cash_balance >= 0);

DO $$
BEGIN
    CREATE TYPE public.subscription_status AS ENUM ('active', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS public.loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES public.finance_accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    principal_amount BIGINT NOT NULL CHECK (principal_amount > 0),
    outstanding_balance BIGINT NOT NULL CHECK (outstanding_balance >= 0),
    annual_interest_rate NUMERIC(6,4) NOT NULL CHECK (annual_interest_rate >= 0),
    payment_amount BIGINT NOT NULL CHECK (payment_amount > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

CREATE INDEX IF NOT EXISTS loans_account_idx ON public.loans (account_id);

CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES public.finance_accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    amount BIGINT NOT NULL CHECK (amount > 0),
    frequency recurrence_frequency NOT NULL,
    status subscription_status NOT NULL DEFAULT 'active',
    next_renewal DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS subscriptions_account_idx
    ON public.subscriptions (account_id, status, next_renewal);

CREATE OR REPLACE FUNCTION public.enforce_account_record_limits()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
    existing_count INTEGER;
BEGIN
    IF TG_TABLE_NAME = 'loans' THEN
        IF NEW.outstanding_balance <= 0 THEN
            RETURN NEW;
        END IF;
        PERFORM pg_advisory_xact_lock(hashtext(NEW.account_id::text || ':loans'));
        SELECT count(*) INTO existing_count
        FROM public.loans
        WHERE account_id = NEW.account_id
            AND outstanding_balance > 0
            AND id <> NEW.id;
        IF existing_count >= 3 THEN
            RAISE EXCEPTION 'An account can have no more than 3 active loans';
        END IF;
    ELSIF TG_TABLE_NAME = 'subscriptions' THEN
        IF NEW.status <> 'active' THEN
            RETURN NEW;
        END IF;
        PERFORM pg_advisory_xact_lock(hashtext(NEW.account_id::text || ':subscriptions'));
        SELECT count(*) INTO existing_count
        FROM public.subscriptions
        WHERE account_id = NEW.account_id
            AND status = 'active'
            AND id <> NEW.id;
        IF existing_count >= 5 THEN
            RAISE EXCEPTION 'An account can have no more than 5 active subscriptions';
        END IF;
    ELSIF TG_TABLE_NAME = 'expenses' THEN
        IF NEW.frequency = 'never'
            OR (NEW.end_date IS NOT NULL AND NEW.end_date < current_date) THEN
            RETURN NEW;
        END IF;
        PERFORM pg_advisory_xact_lock(hashtext(NEW.account_id::text || ':recurring-expenses'));
        SELECT count(*) INTO existing_count
        FROM public.expenses
        WHERE account_id = NEW.account_id
            AND frequency <> 'never'
            AND (end_date IS NULL OR end_date >= current_date)
            AND id <> NEW.id;
        IF existing_count >= 2 THEN
            RAISE EXCEPTION 'An account can have no more than 2 active recurring expenses';
        END IF;
    END IF;
    RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS loans_record_limit ON public.loans;
CREATE TRIGGER loans_record_limit
BEFORE INSERT OR UPDATE ON public.loans
FOR EACH ROW EXECUTE FUNCTION public.enforce_account_record_limits();

DROP TRIGGER IF EXISTS subscriptions_record_limit ON public.subscriptions;
CREATE TRIGGER subscriptions_record_limit
BEFORE INSERT OR UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.enforce_account_record_limits();

DROP TRIGGER IF EXISTS expenses_record_limit ON public.expenses;
CREATE TRIGGER expenses_record_limit
BEFORE INSERT OR UPDATE ON public.expenses
FOR EACH ROW EXECUTE FUNCTION public.enforce_account_record_limits();

COMMIT;
