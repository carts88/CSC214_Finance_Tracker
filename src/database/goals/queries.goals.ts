import { getSql } from "#/database/client";

/**
 * Row shape returned by the goal queries.
 * - `current_amount` and `target_amount` are whole cents (BIGINT), cast to
 *   float8 so they arrive as JS numbers (matching AssetRow and IncomeRow).
 * - `deadline` is 'YYYY-MM-DD' text (or null) so it isn't shifted by the
 *   server's timezone when parsed into a JS Date.
 */
export interface GoalRow {
	id: string;
	name: string;
	current_amount: number;
	target_amount: number;
	monthly_contribution: number | null;
	income_percentage: number | null;
	contribution_started_on: string | null;
	/** Target completion date ('YYYY-MM-DD'), if set. */
	deadline: string | null;
	created_at: string;
}

/**
 * The SELECT/RETURNING list that produces a `GoalRow`. Columns are
 * unqualified so it works in both `SELECT ... FROM goals` and `RETURNING`.
 */
export const GOAL_COLUMNS = `
	id
	, name
	, current_amount::float8 AS current_amount
	, target_amount::float8 AS target_amount
	, monthly_contribution::float8 AS monthly_contribution
	, income_percentage::float8 AS income_percentage
	, contribution_started_on::text AS contribution_started_on
	, deadline::text AS deadline
	, created_at
`;

interface IGoalAccount {
	accountId: string;
}

interface IGoalValues {
	name: string;
	/** Whole cents. Must be >= 0. */
	currentAmount: number;
	/** Whole cents. Must be > 0. */
	targetAmount: number;
	/** 'YYYY-MM-DD' or null. */
	deadline?: string | null;
	/** Fixed automatic contribution in whole cents, if used. */
	monthlyContribution?: number | null;
	/** Share of recurring monthly income to contribute, if used. */
	incomePercentage?: number | null;
}

/**
 * Applies each goal's scheduled contribution once for the current month,
 * deriving percentage-based amounts from recurring income when configured.
 */
async function applyMonthlyGoalContributions(accountId: string): Promise<void> {
	const sql = getSql();
	await sql`
		WITH monthly_income AS (
			SELECT COALESCE(SUM(amount * CASE frequency
				WHEN 'daily' THEN 30.4375
				WHEN 'weekly' THEN 30.4375 / 7
				WHEN 'biweekly' THEN 30.4375 / 14
				WHEN 'monthly' THEN 1
				WHEN 'every_2_months' THEN 1.0 / 2
				WHEN 'every_3_months' THEN 1.0 / 3
				WHEN 'every_4_months' THEN 1.0 / 4
				WHEN 'every_6_months' THEN 1.0 / 6
				WHEN 'yearly' THEN 1.0 / 12
				ELSE 0
			END), 0)::float8 AS amount
			FROM incomes
			WHERE account_id = ${accountId}
				AND frequency <> 'never'
				AND occurred_on <= current_date
				AND (end_date IS NULL OR end_date >= current_date)
		), scheduled AS (
			SELECT
				g.id AS goal_id,
				date_trunc('month', current_date)::date AS period_month,
				LEAST(
					CASE
						WHEN g.monthly_contribution IS NOT NULL
							THEN g.monthly_contribution
						ELSE round(i.amount * g.income_percentage / 100)::bigint
					END,
					GREATEST(g.target_amount - g.current_amount, 0)
				)::bigint AS planned_amount
			FROM public.goals g
			CROSS JOIN monthly_income i
			WHERE g.account_id = ${accountId}
				AND g.contribution_started_on IS NOT NULL
				AND g.contribution_started_on
					<= date_trunc('month', current_date)::date
				AND (g.monthly_contribution IS NOT NULL OR g.income_percentage IS NOT NULL)
		), added AS (
			INSERT INTO public.savings_contributions (
				goal_id, amount, contributed_on, source, period_month
			)
			SELECT goal_id, planned_amount, period_month, 'automatic', period_month
			FROM scheduled
			WHERE planned_amount > 0
			ON CONFLICT (goal_id, period_month) WHERE period_month IS NOT NULL
				DO NOTHING
			RETURNING goal_id, amount
		), totals AS (
			SELECT goal_id, SUM(amount)::bigint AS amount
			FROM added
			GROUP BY goal_id
		)
		UPDATE public.goals g
		SET current_amount = g.current_amount + totals.amount
		FROM totals
		WHERE g.id = totals.goal_id
	`;
}

/**
 * Retrieves all goals for a given finance account, soonest deadline first.
 * @param accountId the finance account these goals belong to
 * @returns the account's goals
 */
export const getUserGoals = async ({
	accountId,
}: IGoalAccount): Promise<GoalRow[]> => {
	const sql = getSql();
	await applyMonthlyGoalContributions(accountId);
	return (await sql`
		SELECT ${sql.unsafe(GOAL_COLUMNS)}
		FROM public.goals
		WHERE account_id = ${accountId}
		ORDER BY deadline ASC NULLS LAST, name
	`) as GoalRow[];
};

/**
 * Creates a goal, or updates it when `goalId` is given and already
 * exists. An update only applies if the goal belongs to `accountId`, so one
 * account can't overwrite another account's goal.
 *
 * @param accountId the finance account that owns the goal
 * @param goalId the existing goal to update, or undefined to create a goal
 * @param name the goal's display name
 * @param currentAmount the amount already saved, in whole cents
 * @param targetAmount the goal's target amount, in whole cents
 * @param deadline the target date, or null when no date is set
 * @returns the saved goal, or null if `goalId` belongs to another account
 */
export const upsertUserGoal = async ({
	accountId,
	goalId,
	name,
	currentAmount,
	targetAmount,
	deadline = null,
	monthlyContribution = null,
	incomePercentage = null,
}: IGoalAccount &
	IGoalValues & { goalId?: string }): Promise<GoalRow | null> => {
	const sql = getSql();
	const rows = (await sql`
		INSERT INTO public.goals AS goals (
			id, account_id, name, current_amount, target_amount, deadline,
			monthly_contribution, income_percentage, contribution_started_on
		)
		VALUES (
			COALESCE(${goalId ?? null}::uuid, gen_random_uuid())
			, ${accountId}
			, ${name}
			, ${currentAmount}
			, ${targetAmount}
			, ${deadline}::date
			, ${monthlyContribution && monthlyContribution > 0 ? monthlyContribution : null}
			, ${incomePercentage && incomePercentage > 0 ? incomePercentage : null}
			, CASE
				WHEN ${monthlyContribution ?? 0} > 0 OR ${incomePercentage ?? 0} > 0
					THEN date_trunc('month', current_date)::date
				ELSE NULL
			END
		)
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name
			, current_amount = EXCLUDED.current_amount
			, target_amount = EXCLUDED.target_amount
			, deadline = EXCLUDED.deadline
			, monthly_contribution = EXCLUDED.monthly_contribution
			, income_percentage = EXCLUDED.income_percentage
			, contribution_started_on = CASE
				WHEN goals.monthly_contribution IS DISTINCT FROM EXCLUDED.monthly_contribution
					OR goals.income_percentage IS DISTINCT FROM EXCLUDED.income_percentage
				THEN EXCLUDED.contribution_started_on
				ELSE goals.contribution_started_on
			END
		WHERE goals.account_id = EXCLUDED.account_id
		RETURNING ${sql.unsafe(GOAL_COLUMNS)}
	`) as GoalRow[];
	return rows[0] ?? null;
};

/**
 * Adds a manual contribution and increases the goal balance atomically.
 *
 * @param accountId the finance account that owns the goal
 * @param goalId the goal to fund
 * @param amount the contribution in whole cents
 * @returns the updated saved amount
 */
export async function addManualSavingsContribution({
	accountId,
	goalId,
	amount,
}: {
	accountId: string;
	goalId: string;
	amount: number;
}): Promise<number> {
	const sql = getSql();
	const rows = (await sql`
		WITH updated AS (
			UPDATE public.goals
			SET current_amount = current_amount + ${amount}
			WHERE id = ${goalId}
				AND account_id = ${accountId}
				AND current_amount + ${amount} <= target_amount
			RETURNING id, current_amount::float8 AS current_amount
		), recorded AS (
			INSERT INTO public.savings_contributions (
				goal_id, amount, contributed_on, source
			)
			SELECT id, ${amount}, current_date, 'manual'
			FROM updated
			RETURNING goal_id
		)
		SELECT updated.current_amount
		FROM updated
		JOIN recorded ON recorded.goal_id = updated.id
	`) as { current_amount: number }[];
	if (!rows[0]) {
		throw new Error(
			"Contribution could not be added. Check the goal's remaining balance.",
		);
	}
	return rows[0].current_amount;
}

/**
 * Deletes a goal from a given finance account.
 *
 * @param accountId the finance account that owns the goal
 * @param goalId the goal to delete
 * @returns the deleted goal, or null if it didn't exist on this account
 */
export const removeUserGoal = async ({
	accountId,
	goalId,
}: IGoalAccount & { goalId: string }): Promise<GoalRow | null> => {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM public.goals
		WHERE account_id = ${accountId} AND id = ${goalId}
		RETURNING ${sql.unsafe(GOAL_COLUMNS)}
	`) as GoalRow[];
	return rows[0] ?? null;
};
