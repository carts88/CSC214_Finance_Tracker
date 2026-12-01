-- Store optional account-profile details outside the managed auth schema.

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_profiles (
    user_id UUID PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    phone TEXT NOT NULL,
    age SMALLINT CHECK (age IS NULL OR age BETWEEN 1 AND 120),
    address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (length(trim(phone)) BETWEEN 7 AND 32)
);

COMMIT;
