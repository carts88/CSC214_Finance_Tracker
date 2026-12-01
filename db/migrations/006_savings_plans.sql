-- Add idempotent monthly contribution plans and their audit records.

BEGIN;

ALTER TABLE public.goals
    ADD COLUMN IF NOT EXISTS monthly_contribution BIGINT,
    ADD COLUMN IF NOT EXISTS income_percentage NUMERIC(5,2),
    ADD COLUMN IF NOT EXISTS contribution_started_on DATE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'goals_contribution_plan_check'
            AND conrelid = 'public.goals'::regclass
    ) THEN
        ALTER TABLE public.goals
            ADD CONSTRAINT goals_contribution_plan_check
            CHECK (
                (monthly_contribution IS NULL OR monthly_contribution > 0)
                AND (income_percentage IS NULL OR income_percentage > 0 AND income_percentage <= 100)
                AND NOT (
                    monthly_contribution IS NOT NULL
                    AND income_percentage IS NOT NULL
                )
                AND (
                    monthly_contribution IS NULL
                    AND income_percentage IS NULL
                    OR contribution_started_on IS NOT NULL
                )
            );
    END IF;
END
$$;

DO $$
BEGIN
    CREATE TYPE public.contribution_source AS ENUM ('manual', 'automatic');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS public.savings_contributions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
    amount BIGINT NOT NULL CHECK (amount > 0),
    contributed_on DATE NOT NULL,
    source public.contribution_source NOT NULL DEFAULT 'manual',
    period_month DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.savings_contributions
    ADD COLUMN IF NOT EXISTS period_month DATE;

CREATE INDEX IF NOT EXISTS savings_contributions_goal_idx
    ON public.savings_contributions (goal_id);
CREATE UNIQUE INDEX IF NOT EXISTS savings_contributions_auto_period_idx
    ON public.savings_contributions (goal_id, period_month)
    WHERE period_month IS NOT NULL;

COMMIT;
