import { getSql } from "#/database/client";
import type { SubscriptionFrequency } from "#/database/subscriptions/schemas.subscriptions";

export interface SubscriptionRow {
	id: string;
	name: string;
	amount: number;
	frequency: SubscriptionFrequency;
	status: "active" | "cancelled";
	next_renewal: string;
	created_at: string;
}

const SUBSCRIPTION_COLUMNS = `
	id
	, name
	, amount::float8 AS amount
	, frequency
	, status
	, next_renewal::text AS next_renewal
	, created_at
`;

/** Returns active and cancelled subscriptions for one account. */
export async function getUserSubscriptions(
	accountId: string,
): Promise<SubscriptionRow[]> {
	const sql = getSql();
	return (await sql`
		SELECT ${sql.unsafe(SUBSCRIPTION_COLUMNS)}
		FROM subscriptions
		WHERE account_id = ${accountId}
		ORDER BY (status = 'active') DESC, next_renewal, name
	`) as SubscriptionRow[];
}

/** Creates or updates a subscription, preserving account ownership. */
export async function upsertUserSubscription({
	accountId,
	subscriptionId,
	name,
	amount,
	frequency,
	nextRenewal,
}: {
	accountId: string;
	subscriptionId?: string;
	name: string;
	amount: number;
	frequency: SubscriptionFrequency;
	nextRenewal: string;
}): Promise<SubscriptionRow | null> {
	const sql = getSql();
	const rows = (await sql`
		INSERT INTO subscriptions (
			id, account_id, name, amount, frequency, status, next_renewal
		)
		VALUES (
			COALESCE(${subscriptionId ?? null}::uuid, gen_random_uuid()),
			${accountId},
			${name},
			${amount},
			${frequency}::recurrence_frequency,
			'active',
			${nextRenewal}::date
		)
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			amount = EXCLUDED.amount,
			frequency = EXCLUDED.frequency,
			next_renewal = EXCLUDED.next_renewal,
			status = 'active'
		WHERE subscriptions.account_id = EXCLUDED.account_id
		RETURNING ${sql.unsafe(SUBSCRIPTION_COLUMNS)}
	`) as SubscriptionRow[];
	return rows[0] ?? null;
}

/** Marks a subscription cancelled without deleting its record. */
export async function cancelUserSubscription({
	accountId,
	subscriptionId,
}: {
	accountId: string;
	subscriptionId: string;
}): Promise<SubscriptionRow | null> {
	const sql = getSql();
	const rows = (await sql`
		UPDATE subscriptions
		SET status = 'cancelled'
		WHERE account_id = ${accountId}
			AND id = ${subscriptionId}
			AND status = 'active'
		RETURNING ${sql.unsafe(SUBSCRIPTION_COLUMNS)}
	`) as SubscriptionRow[];
	return rows[0] ?? null;
}

/** Deletes a subscription belonging to the requested account. */
export async function removeUserSubscription({
	accountId,
	subscriptionId,
}: {
	accountId: string;
	subscriptionId: string;
}): Promise<SubscriptionRow | null> {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM subscriptions
		WHERE account_id = ${accountId} AND id = ${subscriptionId}
		RETURNING ${sql.unsafe(SUBSCRIPTION_COLUMNS)}
	`) as SubscriptionRow[];
	return rows[0] ?? null;
}
