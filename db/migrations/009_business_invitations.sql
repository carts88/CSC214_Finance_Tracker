BEGIN;

CREATE TABLE IF NOT EXISTS public.business_account_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES public.finance_accounts(id) ON DELETE CASCADE,
    inviter_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    email TEXT NOT NULL CHECK (email = lower(trim(email))),
    role public.membership_role NOT NULL CHECK (role <> 'owner'),
    token_hash TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS business_invitations_pending_email_idx
    ON public.business_account_invitations (account_id, lower(email))
    WHERE accepted_at IS NULL;

CREATE INDEX IF NOT EXISTS business_invitations_expiration_idx
    ON public.business_account_invitations (expires_at)
    WHERE accepted_at IS NULL;

COMMIT;
