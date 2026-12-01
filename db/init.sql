-- migrations/001_init.sql
-- Finance Tracking App (Group 2, CSC 214) — initial schema for Neon Postgres.
-- This was built from the class diagram in Final_UMLSequence_sheets.
--
-- Conventions
--   * Money is stored as whole cents in BIGINT ($12.50 -> 1250).
--   * Every financial record belongs to an ACCOUNT, not a user.
--     Users reach accounts through account_members (personal and business alike).
--   * ON DELETE CASCADE from finance_accounts -> records means deleting an account, and all of its attached records
--     deletes all of its data (the "delete my account and all data" requirement).
--   * gen_random_uuid() is built into Postgres 13+ (Neon supports it).

BEGIN;

-- ---------- Enums (the diagram's enum types) ----------

CREATE TYPE account_type        AS ENUM ('personal', 'business');
CREATE TYPE membership_role     AS ENUM ('owner', 'admin', 'member', 'viewer');
CREATE TYPE membership_status   AS ENUM ('invited', 'active', 'removed');
CREATE TYPE recurrence_frequency AS ENUM (
    'never',
    'daily',
    'weekly',
    'biweekly',
    'monthly',
    'every_2_months',
    'every_3_months',
    'every_4_months',
    'every_6_months',
    'yearly'
);
CREATE TYPE subscription_status AS ENUM ('active', 'cancelled');
CREATE TYPE goal_status         AS ENUM ('active', 'completed', 'abandoned');
CREATE TYPE contribution_source AS ENUM ('manual', 'automatic');
CREATE TYPE theme               AS ENUM ('light', 'dark', 'system');

CREATE FUNCTION public.recurrence_step(f recurrence_frequency)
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

CREATE FUNCTION public.recurrence_min_days(f recurrence_frequency)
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

-- ---------- Identity & access ----------

-- Users, sessions and passwords live in Neon Auth (Better Auth), in the
-- neon_auth schema. We do NOT create a users table; we reference
-- neon_auth."user"(id) instead. The diagram's User class maps to that table.
--
-- CHECK FIRST: run this in the Neon SQL Editor before running this file:
--   SELECT data_type FROM information_schema.columns
--   WHERE table_schema = 'neon_auth' AND table_name = 'user' AND column_name = 'id';
-- If it says 'uuid', leave this file alone. If it says 'text', replace
-- "UUID NOT NULL REFERENCES neon_auth" with "TEXT NOT NULL REFERENCES neon_auth"
-- and "UUID PRIMARY KEY REFERENCES neon_auth" with "TEXT PRIMARY KEY REFERENCES neon_auth" (2 places).

-- Named finance_accounts (not "accounts") so it is never confused with
-- Better Auth's own neon_auth.account table, which stores login credentials.
-- Account + PersonalAccount + BusinessAccount collapsed into ONE table
-- ("single-table inheritance"). Business-only columns are nullable.
-- PersonalAccount.ownerId is replaced by an 'owner' row in account_members.
CREATE TABLE finance_accounts (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          TEXT NOT NULL,
    type          account_type NOT NULL,
    base_currency CHAR(3) NOT NULL DEFAULT 'USD',   -- ISO 4217 code
    opening_cash_balance BIGINT NOT NULL DEFAULT 0 CHECK (opening_cash_balance >= 0),
    legal_name    TEXT,                             -- business only
    tax_id        TEXT,                             -- business only
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (type = 'business' OR (legal_name IS NULL AND tax_id IS NULL))
);

-- Junction table for the many-to-many User <-> Account relationship.
-- Deleting a user removes their memberships; the app should also delete
-- any finance_accounts where they were the only owner (e.g. their personal one).
CREATE TABLE account_members (
    user_id    UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    role       membership_role   NOT NULL DEFAULT 'member',
    status     membership_status NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, account_id)
);
CREATE INDEX account_members_account_idx ON account_members (account_id);

CREATE TABLE business_account_invitations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id  UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    inviter_id  UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    email       TEXT NOT NULL CHECK (email = lower(trim(email))),
    role        membership_role NOT NULL CHECK (role <> 'owner'),
    token_hash  TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    expires_at  TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX business_invitations_pending_email_idx
    ON business_account_invitations (account_id, lower(email))
    WHERE accepted_at IS NULL;
CREATE INDEX business_invitations_expiration_idx
    ON business_account_invitations (expires_at)
    WHERE accepted_at IS NULL;

-- 1-to-1 with users: user_id is both the primary key and the foreign key.
CREATE TABLE user_preferences (
    user_id      UUID PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    currency     CHAR(3) NOT NULL DEFAULT 'USD',
    theme        theme   NOT NULL DEFAULT 'system',
    compact_mode BOOLEAN NOT NULL DEFAULT false,
    font_size    TEXT    NOT NULL DEFAULT 'md' CHECK (font_size IN ('sm', 'md', 'lg'))
);

CREATE TABLE user_profiles (
    user_id      UUID PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    phone        TEXT NOT NULL CHECK (length(trim(phone)) BETWEEN 7 AND 32),
    age          SMALLINT CHECK (age IS NULL OR age BETWEEN 1 AND 120),
    address      TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Financial records (Account 1 ---- 0..* Record) ----------

CREATE TABLE incomes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id  UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    amount      BIGINT NOT NULL CHECK (amount > 0),
    occurred_on DATE   NOT NULL,
    source      TEXT   NOT NULL,
    frequency   recurrence_frequency NOT NULL DEFAULT 'never',
    end_date    DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_date IS NULL OR (frequency <> 'never' AND end_date >= occurred_on))
);
CREATE INDEX incomes_account_date_idx ON incomes (account_id, occurred_on);

CREATE TABLE expenses (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id  UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    amount      BIGINT NOT NULL CHECK (amount > 0),
    occurred_on DATE   NOT NULL,
    category    TEXT   NOT NULL,
    description TEXT,                                 -- not in diagram
    frequency   recurrence_frequency NOT NULL DEFAULT 'never',
    end_date    DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_date IS NULL OR (frequency <> 'never' AND end_date >= occurred_on))
);
CREATE INDEX expenses_account_date_idx ON expenses (account_id, occurred_on);

-- Legacy subscription table retained for compatibility. New recurring
-- expenses use the frequency/end_date fields on expenses.
CREATE TABLE subscriptions (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id   UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    name         TEXT   NOT NULL,                     -- not in diagram
    amount       BIGINT NOT NULL CHECK (amount > 0),
    frequency    recurrence_frequency NOT NULL,
    status       subscription_status  NOT NULL DEFAULT 'active',
    next_renewal DATE   NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_account_idx ON subscriptions (account_id);

CREATE TABLE loans (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id           UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    name                 TEXT   NOT NULL,             -- not in diagram
    principal_amount     BIGINT NOT NULL CHECK (principal_amount > 0),
    outstanding_balance  BIGINT NOT NULL CHECK (outstanding_balance >= 0),
    annual_interest_rate NUMERIC(6,4) NOT NULL CHECK (annual_interest_rate >= 0), -- 0.0525 = 5.25%
    payment_amount       BIGINT NOT NULL CHECK (payment_amount > 0),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX loans_account_idx ON loans (account_id);

CREATE TABLE assets (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    name       TEXT    NOT NULL,
    value      BIGINT  NOT NULL CHECK (value >= 0),
    category   TEXT    NOT NULL DEFAULT 'Other',
    description TEXT,
    acquired_on DATE   NOT NULL DEFAULT current_date,
    is_cash    BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX assets_account_idx ON assets (account_id);

-- Goals store current_amount directly; contributions remain available as a
-- separate history table for use by a future contribution workflow.
CREATE TABLE goals (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id    UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    name          VARCHAR(100) NOT NULL,
    current_amount BIGINT NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
    target_amount BIGINT NOT NULL CHECK (target_amount > 0),
    monthly_contribution BIGINT CHECK (monthly_contribution IS NULL OR monthly_contribution > 0),
    income_percentage NUMERIC(5,2) CHECK (income_percentage IS NULL OR income_percentage > 0 AND income_percentage <= 100),
    contribution_started_on DATE,
    deadline      DATE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (NOT (monthly_contribution IS NOT NULL AND income_percentage IS NOT NULL)),
    CHECK (
        (monthly_contribution IS NULL AND income_percentage IS NULL)
        OR contribution_started_on IS NOT NULL
    )
);
CREATE INDEX idx_goals_account_id ON goals (account_id);

-- SavingsGoal 1 ---- 0..* SavingsContribution
CREATE TABLE savings_contributions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id        UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    amount         BIGINT NOT NULL CHECK (amount > 0),
    contributed_on DATE   NOT NULL,
    source         contribution_source NOT NULL DEFAULT 'manual',
    period_month   DATE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX savings_contributions_goal_idx ON savings_contributions (goal_id);
CREATE UNIQUE INDEX savings_contributions_auto_period_idx
    ON savings_contributions (goal_id, period_month)
    WHERE period_month IS NOT NULL;

-- Enforce the account limits in the requirements for every write path.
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

CREATE TRIGGER loans_record_limit
BEFORE INSERT OR UPDATE ON public.loans
FOR EACH ROW EXECUTE FUNCTION public.enforce_account_record_limits();

CREATE TRIGGER subscriptions_record_limit
BEFORE INSERT OR UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.enforce_account_record_limits();

CREATE TRIGGER expenses_record_limit
BEFORE INSERT OR UPDATE ON public.expenses
FOR EACH ROW EXECUTE FUNCTION public.enforce_account_record_limits();

COMMIT;