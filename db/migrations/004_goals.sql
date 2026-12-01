-- Adds the goals table for databases that were initialized before goals existed.

CREATE TABLE IF NOT EXISTS goals (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	account_id UUID NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
	name VARCHAR(100) NOT NULL,
	current_amount BIGINT NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
	target_amount BIGINT NOT NULL CHECK (target_amount > 0),
	deadline DATE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_goals_account_id ON goals (account_id);