import { getSql } from "#/database/client";
import { SUBSCRIPTION_CATEGORY } from "#/database/expenses/schemas.expenses";
import {
	SCHEDULE_WINDOWS,
	type ScheduleWindowKey,
	scheduleWindowKey,
	UPCOMING_DAYS,
} from "#/database/finances/constants.finances";
import type { Frequency } from "#/database/schemas.recurrence";

/**
 * Dashboard aggregates. All money is whole cents, cast to float8 so it arrives
 * as a JS number (see ExpenseRow). Dates are 'YYYY-MM-DD' text.
 *
 * The queries are assembled from reusable fragments:
 * - Fragments that carry values (account id, date bounds) are nested `sql`
 *   templates, so their values stay bound parameters.
 * - Fixed SQL text (column lists, CASE expressions, a table name from a closed
 *   union) goes in with `sql.unsafe`. Never pass user input to `sql.unsafe`.
 */

/** A composable `sql` template that hasn't been run yet. */
export type SqlFragment = ReturnType<ReturnType<typeof getSql>>;

/** Tables whose rows can repeat (`frequency` + `end_date`). */
type RecurringTable = "incomes" | "expenses";

/** First and last day of the current calendar month, as SQL date expressions. */
const MONTH_START = "date_trunc('month', current_date)::date";
const MONTH_END =
	"(date_trunc('month', current_date) + interval '1 month - 1 day')::date";

/**
 * Multiplier that turns one occurrence's amount into a per-month amount,
 * e.g. a weekly $10 is about $43.48/month. Unqualified so it works on any
 * table with a `frequency` column.
 */
const MONTHLY_FACTOR = `
	CASE frequency
		WHEN 'daily'          THEN 30.4375
		WHEN 'weekly'         THEN 30.4375 / 7
		WHEN 'biweekly'       THEN 30.4375 / 14
		WHEN 'monthly'        THEN 1
		WHEN 'every_2_months' THEN 1.0 / 2
		WHEN 'every_3_months' THEN 1.0 / 3
		WHEN 'every_4_months' THEN 1.0 / 4
		WHEN 'every_6_months' THEN 1.0 / 6
		WHEN 'yearly'         THEN 1.0 / 12
		ELSE 0
	END
`;

/**
 * `next_7_days, next_30_days, ...` columns: the total of expense occurrences
 * from today up to (not including) today + N days. Built from numeric
 * constants only, so `sql.unsafe` is safe here.
 */
const SCHEDULE_WINDOW_COLUMNS = SCHEDULE_WINDOWS.map(
	(days) => `
		COALESCE(SUM(amount) FILTER (
			WHERE on_date >= current_date AND on_date < current_date + ${days}
		), 0)::float8 AS ${scheduleWindowKey(days)}`,
).join(",");

/**
 * Every dated occurrence of an account's incomes or expenses up to and
 * including `through` (an SQL date fragment, e.g. sql`current_date + 30`).
 * A one-off row yields itself once; a series yields one row per occurrence.
 * Columns: all of the table's columns plus `on_date`.
 *
 * Occurrence k is occurred_on + k * step, counted from the start every time
 * so month-end dates don't drift (Jan 31 -> Feb 28 -> Mar 31), matching
 * EXPENSE_COLUMNS and lib/utils/helpers/recurrence.ts. recurrence_min_days
 * gives an upper bound on k; the WHERE trims anything past the bounds.
 */
export function occurrencesThrough(
	table: RecurringTable,
	accountId: string,
	through: SqlFragment,
): SqlFragment {
	const sql = getSql();
	return sql`
		SELECT t.*, o.on_date
		FROM ${sql.unsafe(table)} t
		CROSS JOIN LATERAL generate_series(
			0,
			CASE WHEN t.frequency = 'never' THEN 0
				ELSE (LEAST(t.end_date, ${through}) - t.occurred_on)
					/ recurrence_min_days(t.frequency)
			END
		) AS k(n)
		CROSS JOIN LATERAL (
			SELECT (
				t.occurred_on
				+ COALESCE(k.n * recurrence_step(t.frequency), interval '0')
			)::date AS on_date
		) o
		WHERE t.account_id = ${accountId}
			AND o.on_date <= ${through}
			AND (t.end_date IS NULL OR o.on_date <= t.end_date)
	`;
}

/**
 * Every occurrence of an expense linked to a loan (a loan payment) up to and
 * including `through`. Columns: loan_id, on_date, amount.
 */
export function loanPaymentsThrough(
	accountId: string,
	through: SqlFragment,
): SqlFragment {
	const sql = getSql();
	return sql`
		SELECT loan_id, on_date, amount
		FROM (${occurrencesThrough("expenses", accountId, through)}) o
		WHERE loan_id IS NOT NULL
	`;
}

/**
 * Total paid toward each loan through today, from loan-payment expenses.
 * A payment counts from the date it's paid, so future-dated ones don't yet.
 * Columns: loan_id, paid. Loans with no payments have no row.
 *
 * A loan's remaining balance is GREATEST(outstanding_balance - paid, 0):
 * `outstanding_balance` is the balance entered on the loan, before any
 * recorded payments.
 */
export function loanPaidToDate(accountId: string): SqlFragment {
	const sql = getSql();
	return sql`
		SELECT loan_id, SUM(amount) AS paid
		FROM (${loanPaymentsThrough(accountId, sql`current_date`)}) lp
		GROUP BY loan_id
	`;
}

/**
 * How far ahead loan payments are expanded to total up what's scheduled.
 * Repeating loan payments always have an end date (they stop when the loan
 * is paid off), so this only bounds rows saved some other way.
 */
export function loanScheduleHorizon(): SqlFragment {
	const sql = getSql();
	return sql`(current_date + interval '50 years')::date`;
}

/**
 * Subscriptions (repeating expenses in SUBSCRIPTION_CATEGORY) that still have
 * an occurrence ahead of them, as `SubscriptionRow`s. Shared by the
 * subscriptions list and the summary totals so the two always agree.
 */
function activeSubscriptions(accountId: string): SqlFragment {
	const sql = getSql();
	return sql`
		SELECT
			e.id
			, COALESCE(e.description, e.category) AS name
			, e.amount::float8 AS amount
			, e.frequency
			, due.next_occurrence::text AS next_occurrence
			, (e.amount * ${sql.unsafe(MONTHLY_FACTOR)})::float8 AS monthly_cost
		FROM expenses e
		CROSS JOIN LATERAL (
			SELECT min((e.occurred_on + k.n * recurrence_step(e.frequency))::date)
				AS next_occurrence
			FROM generate_series(
				0,
				(GREATEST(current_date, e.occurred_on) - e.occurred_on)
					/ recurrence_min_days(e.frequency) + 1
			) AS k(n)
			WHERE e.occurred_on + k.n * recurrence_step(e.frequency) >= current_date
		) due
		WHERE e.account_id = ${accountId}
			AND e.category = ${SUBSCRIPTION_CATEGORY}
			AND e.frequency <> 'never'
			AND due.next_occurrence IS NOT NULL
			AND (e.end_date IS NULL OR due.next_occurrence <= e.end_date)
	`;
}

/**
 * One row of account totals. Also has a `next_N_days` column per
 * SCHEDULE_WINDOWS entry: expenses due from today up to today + N days.
 */
export interface DashboardSummaryRow extends Record<ScheduleWindowKey, number> {
	/** Every income occurrence up to and including today. */
	income_to_date: number;
	/** Income occurrences anywhere in the current calendar month. */
	income_this_month: number;
	expense_to_date: number;
	expense_this_month: number;
	/** income_to_date - expense_to_date. */
	total_money: number;
	/** Current value of every asset on the account. */
	asset_total: number;
	asset_count: number;
	/** Liquidity entered when the account begins tracking. */
	opening_cash_balance: number;
	/** Remaining balance on active loans, after loan payments to date. */
	debt_total: number;
	/** total_money + asset_total - debt_total. */
	net_worth: number;
	subscription_count: number;
	/** Sum of the active subscriptions' monthly equivalents. */
	subscription_monthly_total: number;
}

/** An active subscription, with its cost converted to per-month. */
export interface SubscriptionRow {
	id: string;
	name: string;
	amount: number;
	frequency: Frequency;
	/** Renewal date advanced to the next occurrence when the stored date passed. */
	next_occurrence: string;
	monthly_cost: number;
}

/** One upcoming occurrence of an expense (series expanded). */
export interface UpcomingExpenseRow {
	/** The expense row this occurrence comes from (not unique per row). */
	id: string;
	on_date: string;
	category: string;
	description: string | null;
	frequency: Frequency;
	amount: number;
}

/** Builds the dashboard summary, including forecasts, assets, debts, and cash. */
function summaryQuery(accountId: string): SqlFragment {
	const sql = getSql();
	// Far enough ahead for both the month end and the longest window.
	const horizon = sql`current_date + ${Math.max(...SCHEDULE_WINDOWS)}::int`;
	return sql`
		WITH inc AS (
			${occurrencesThrough("incomes", accountId, horizon)}
		)
		, exp AS (
			${occurrencesThrough("expenses", accountId, horizon)}
		)
		, inc_totals AS (
			SELECT
				COALESCE(SUM(amount) FILTER (WHERE on_date <= current_date), 0) AS to_date
				, COALESCE(SUM(amount) FILTER (
					WHERE on_date BETWEEN ${sql.unsafe(MONTH_START)} AND ${sql.unsafe(MONTH_END)}
				), 0) AS this_month
			FROM inc
		)
		, exp_totals AS (
			SELECT
				COALESCE(SUM(amount) FILTER (WHERE on_date <= current_date), 0) AS to_date
				, COALESCE(SUM(amount) FILTER (
					WHERE on_date BETWEEN ${sql.unsafe(MONTH_START)} AND ${sql.unsafe(MONTH_END)}
				), 0) AS this_month
				, ${sql.unsafe(SCHEDULE_WINDOW_COLUMNS)}
			FROM exp
		)
		, subs AS (
			SELECT
				count(*)::int AS n
				, COALESCE(SUM(monthly_cost), 0)::float8 AS monthly_total
			FROM (${activeSubscriptions(accountId)}) a
		)
		, asset_totals AS (
			SELECT
				COALESCE(SUM(value), 0) AS total
				, count(*)::int AS n
			FROM assets
			WHERE account_id = ${accountId}
		)
		, debt_totals AS (
			SELECT COALESCE(SUM(
				GREATEST(l.outstanding_balance - COALESCE(p.paid, 0), 0)
			), 0)::float8 AS total
			FROM loans l
			LEFT JOIN (${loanPaidToDate(accountId)}) p ON p.loan_id = l.id
			WHERE l.account_id = ${accountId}
				AND l.outstanding_balance > 0
		)
		, cash_balance AS (
			SELECT opening_cash_balance::float8 AS amount
			FROM finance_accounts
			WHERE id = ${accountId}
		)
		SELECT
			i.to_date::float8 AS income_to_date
			, i.this_month::float8 AS income_this_month
			, e.to_date::float8 AS expense_to_date
			, e.this_month::float8 AS expense_this_month
			, (i.to_date - e.to_date + c.amount)::float8 AS total_money
			, a.total::float8 AS asset_total
			, a.n AS asset_count
			, c.amount AS opening_cash_balance
			, d.total AS debt_total
			, (i.to_date - e.to_date + c.amount + a.total - d.total)::float8 AS net_worth
			, ${sql.unsafe(SCHEDULE_WINDOWS.map((d) => `e.${scheduleWindowKey(d)}`).join(", "))}
			, s.n AS subscription_count
			, s.monthly_total AS subscription_monthly_total
		FROM inc_totals i, exp_totals e, subs s, asset_totals a, debt_totals d, cash_balance c
	`;
}

function subscriptionsQuery(accountId: string): SqlFragment {
	const sql = getSql();
	return sql`
		SELECT *
		FROM (${activeSubscriptions(accountId)}) a
		ORDER BY next_occurrence, name
	`;
}

function upcomingExpensesQuery(accountId: string): SqlFragment {
	const sql = getSql();
	return sql`
		SELECT
			id
			, on_date::text AS on_date
			, category
			, description
			, frequency
			, amount::float8 AS amount
		FROM (
			${occurrencesThrough("expenses", accountId, sql`current_date + ${UPCOMING_DAYS}::int`)}
		) e
		WHERE on_date >= current_date
		ORDER BY on_date, category
		LIMIT 100
	`;
}

export interface AccountDashboard {
	summary: DashboardSummaryRow;
	subscriptions: SubscriptionRow[];
	upcoming: UpcomingExpenseRow[];
}

/**
 * Everything the dashboard shows for one finance account. The three queries
 * go in one HTTP round-trip as a read-only transaction, so they all see the
 * same snapshot of the data.
 *
 * @param accountId the finance account to summarise
 */
export const getAccountDashboard = async ({
	accountId,
}: {
	accountId: string;
}): Promise<AccountDashboard> => {
	const sql = getSql();
	const [summary, subscriptions, upcoming] = (await sql.transaction(
		[
			summaryQuery(accountId),
			subscriptionsQuery(accountId),
			upcomingExpensesQuery(accountId),
		],
		{ readOnly: true },
	)) as [DashboardSummaryRow[], SubscriptionRow[], UpcomingExpenseRow[]];
	// The summary aggregates with no GROUP BY, so it always returns one row.
	return { summary: summary[0], subscriptions, upcoming };
};
