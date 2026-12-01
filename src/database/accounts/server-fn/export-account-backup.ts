import { createServerFn } from "@tanstack/react-start";
import { getSql } from "#/database/client";
import { authMiddleware } from "#/lib/auth/middleware";

type JsonValue =
	| null
	| boolean
	| number
	| string
	| JsonValue[]
	| { [key: string]: JsonValue };

interface AccountBackup {
	version: number;
	exportedAt?: string;
	preferences?: JsonValue;
	accounts: JsonValue[];
}

/**
 * Exports the signed-in user's accessible accounts and financial records as JSON.
 *
 * @returns A versioned backup containing accounts, records, and preferences.
 */
export const exportAccountBackupFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(async ({ context }) => {
		const sql = getSql();
		const rows = (await sql`
			WITH account_data AS (
				SELECT
					jsonb_build_object(
						'id', fa.id,
						'name', fa.name,
						'type', fa.type,
						'base_currency', fa.base_currency,
						'opening_cash_balance', fa.opening_cash_balance,
						'created_at', fa.created_at
					) AS account,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(i) ORDER BY i.occurred_on, i.created_at)
						FROM incomes i WHERE i.account_id = fa.id
					), '[]'::jsonb) AS incomes,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(e) ORDER BY e.occurred_on, e.created_at)
						FROM expenses e WHERE e.account_id = fa.id
					), '[]'::jsonb) AS expenses,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at)
						FROM assets a WHERE a.account_id = fa.id
					), '[]'::jsonb) AS assets,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(l) ORDER BY l.created_at)
						FROM loans l WHERE l.account_id = fa.id
					), '[]'::jsonb) AS loans,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(s) ORDER BY s.created_at)
						FROM subscriptions s WHERE s.account_id = fa.id
					), '[]'::jsonb) AS subscriptions,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(g) ORDER BY g.created_at)
						FROM goals g WHERE g.account_id = fa.id
					), '[]'::jsonb) AS goals,
					COALESCE((
						SELECT jsonb_agg(to_jsonb(c) ORDER BY c.contributed_on, c.created_at)
						FROM savings_contributions c
						JOIN goals g ON g.id = c.goal_id
						WHERE g.account_id = fa.id
					), '[]'::jsonb) AS savings_contributions
				FROM finance_accounts fa
				JOIN account_members am ON am.account_id = fa.id
				WHERE am.user_id = ${context.user.sub}::uuid
					AND am.status = 'active'
			)
			SELECT jsonb_build_object(
				'version', 1,
				'exportedAt', now(),
				'preferences', (
					SELECT to_jsonb(up) FROM user_preferences up
					WHERE up.user_id = ${context.user.sub}::uuid
				),
				'accounts', COALESCE(jsonb_agg(to_jsonb(account_data)), '[]'::jsonb)
			) AS backup
			FROM account_data
		`) as { backup: AccountBackup }[];
		return rows[0]?.backup ?? { version: 1, accounts: [] };
	});
