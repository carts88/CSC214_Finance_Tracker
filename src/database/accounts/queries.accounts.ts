import type { MembershipRole } from "#/database/accounts/roles";
import { getSql } from "#/database/client";

/** A finance account the user belongs to, with their role on it. */
export interface UserAccountRow {
	id: string;
	name: string;
	type: "personal" | "business";
	base_currency: string;
	opening_cash_balance: number;
	role: MembershipRole;
}

/**
 * Makes sure the user owns a personal finance account, creating one named
 * "Personal" if they don't. Safe to call on every visit: a per-user advisory
 * lock stops two simultaneous first visits from creating two accounts.
 *
 * @param userId the Neon Auth user id
 */
export const ensurePersonalAccount = async ({
	userId,
}: {
	userId: string;
}): Promise<void> => {
	const sql = getSql();
	await sql.transaction([
		sql`SELECT pg_advisory_xact_lock(hashtext(${`personal-account:${userId}`}))`,
		sql`
			WITH existing AS (
				SELECT fa.id
				FROM finance_accounts fa
				JOIN account_members am ON am.account_id = fa.id
				WHERE am.user_id = ${userId}::uuid
					AND am.role = 'owner'
					AND fa.type = 'personal'
				LIMIT 1
			)
			, new_account AS (
				INSERT INTO finance_accounts (name, type, base_currency)
				SELECT
					'Personal'
					, 'personal'
					-- New accounts start in the user's chosen currency, if any.
					, COALESCE(
						(SELECT up.currency FROM user_preferences up WHERE up.user_id = ${userId}::uuid)
						, 'USD'
					)
				WHERE NOT EXISTS (SELECT 1 FROM existing)
				RETURNING id
			)
			INSERT INTO account_members (user_id, account_id, role, status)
			SELECT ${userId}::uuid, na.id, 'owner', 'active'
			FROM new_account na
		`,
	]);
};

/**
 * Lists the finance accounts the user is an active member of, personal
 * accounts first.
 *
 * @param userId the Neon Auth user id
 */
export const getUserAccounts = async ({
	userId,
}: {
	userId: string;
}): Promise<UserAccountRow[]> => {
	const sql = getSql();
	return (await sql`
		SELECT
			fa.id
			, fa.name
			, fa.type
			, fa.base_currency
			, fa.opening_cash_balance::float8 AS opening_cash_balance
			, am.role
		FROM account_members am
		JOIN finance_accounts fa ON fa.id = am.account_id
		WHERE am.user_id = ${userId}::uuid
			AND am.status = 'active'
		ORDER BY (fa.type = 'personal') DESC, fa.created_at
	`) as UserAccountRow[];
};

export interface AccountMemberRow {
	user_id: string;
	email: string;
	role: MembershipRole;
	status: "active" | "invited" | "removed";
}

/** Creates a separate business account and gives its creator the owner role. */
export async function createBusinessAccount({
	userId,
	name,
	baseCurrency,
	legalName,
	taxId,
}: {
	userId: string;
	name: string;
	baseCurrency: string;
	legalName?: string | null;
	taxId?: string | null;
}): Promise<UserAccountRow> {
	const sql = getSql();
	const rows = (await sql`
		WITH created AS (
			INSERT INTO finance_accounts (name, type, base_currency, legal_name, tax_id)
			VALUES (${name}, 'business', ${baseCurrency}, ${legalName ?? null}, ${taxId ?? null})
			RETURNING id, name, type, base_currency
		), membership AS (
			INSERT INTO account_members (user_id, account_id, role, status)
			SELECT ${userId}::uuid, created.id, 'owner', 'active'
			FROM created
		)
		SELECT id, name, type, base_currency, 'owner'::membership_role AS role
		FROM created
	`) as UserAccountRow[];
	if (!rows[0]) throw new Error("Business account was not created");
	return rows[0];
}

/** Lists the signed-in account's members and their current access levels. */
export async function getAccountMembers(
	accountId: string,
): Promise<AccountMemberRow[]> {
	const sql = getSql();
	return (await sql`
		SELECT am.user_id, u.email, am.role, am.status
		FROM account_members am
		JOIN neon_auth."user" u ON u.id = am.user_id
		JOIN finance_accounts fa ON fa.id = am.account_id AND fa.type = 'business'
		WHERE am.account_id = ${accountId}
			AND am.status <> 'removed'
		ORDER BY (am.role = 'owner') DESC, lower(u.email)
	`) as AccountMemberRow[];
}

/** Grants an existing Neon Auth user access to a business account. */
export async function addAccountMember({
	accountId,
	email,
	role,
}: {
	accountId: string;
	email: string;
	role: Exclude<MembershipRole, "owner">;
}): Promise<AccountMemberRow> {
	const sql = getSql();
	const rows = (await sql`
		WITH target AS (
			SELECT u.id, u.email
			FROM neon_auth."user" u
			WHERE lower(u.email) = lower(${email})
				AND EXISTS (
					SELECT 1 FROM finance_accounts fa
					WHERE fa.id = ${accountId} AND fa.type = 'business'
				)
			LIMIT 1
		), membership AS (
			INSERT INTO account_members (user_id, account_id, role, status)
			SELECT target.id, ${accountId}, ${role}::membership_role, 'active'
			FROM target
			ON CONFLICT (user_id, account_id) DO UPDATE
				SET role = EXCLUDED.role, status = 'active'
				WHERE account_members.role <> 'owner'
			RETURNING user_id, account_id, role, status
		)
		SELECT m.user_id, t.email, m.role, m.status
		FROM membership m
		JOIN target t ON t.id = m.user_id
	`) as AccountMemberRow[];
	if (!rows[0]) {
		throw new Error(
			"No eligible user was found. Check the email and do not assign an owner role.",
		);
	}
	return rows[0];
}

/** Removes a non-owner member from a business account. */
export async function removeAccountMember({
	accountId,
	userId,
}: {
	accountId: string;
	userId: string;
}): Promise<boolean> {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM account_members
		WHERE account_id = ${accountId}
			AND user_id = ${userId}::uuid
			AND role <> 'owner'
			AND EXISTS (
				SELECT 1 FROM finance_accounts fa
				WHERE fa.id = ${accountId} AND fa.type = 'business'
			)
		RETURNING user_id
	`) as { user_id: string }[];
	return rows.length > 0;
}

/** Updates a business account's display name and base currency. */
export async function updateBusinessAccount({
	accountId,
	name,
	baseCurrency,
}: {
	accountId: string;
	name: string;
	baseCurrency: string;
}): Promise<boolean> {
	const sql = getSql();
	const rows = (await sql`
		UPDATE finance_accounts
		SET name = ${name}, base_currency = ${baseCurrency}
		WHERE id = ${accountId} AND type = 'business'
		RETURNING id
	`) as { id: string }[];
	return rows.length > 0;
}

/** Deletes a business account and its cascading financial records. */
export async function deleteBusinessAccount({
	accountId,
	userId,
}: {
	accountId: string;
	userId: string;
}): Promise<boolean> {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM finance_accounts
		WHERE id = ${accountId} AND type = 'business'
			AND EXISTS (
				SELECT 1 FROM account_members
				WHERE account_id = ${accountId}
					AND user_id = ${userId}::uuid
					AND role = 'owner'
					AND status = 'active'
			)
		RETURNING id
	`) as { id: string }[];
	return rows.length > 0;
}

/** Updates an account's opening liquidity balance in whole cents. */
export async function setOpeningCashBalance({
	accountId,
	amount,
}: {
	accountId: string;
	amount: number;
}): Promise<boolean> {
	const sql = getSql();
	const rows = (await sql`
		UPDATE finance_accounts
		SET opening_cash_balance = ${amount}
		WHERE id = ${accountId}
		RETURNING id
	`) as { id: string }[];
	return rows.length > 0;
}
