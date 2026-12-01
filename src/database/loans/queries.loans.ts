import { getSql } from "#/database/client";
import {
	loanPaymentsThrough,
	loanScheduleHorizon,
	type SqlFragment,
} from "#/database/finances/queries.finances";
import type { LoanPayment, LoanPaymentAdjustments } from "#/lib/loan-payments";

export interface LoanRow {
	id: string;
	name: string;
	principal_amount: number;
	/** The balance entered on the loan, before any recorded loan payments. */
	outstanding_balance: number;
	annual_interest_rate: number;
	/** Planned monthly payment; only used for the payoff estimate. */
	payment_amount: number;
	/**
	 * Sum of loan-payment expenses (expenses linked to this loan) paid on or
	 * before today. Repeating ones count once per occurrence so far.
	 */
	total_paid: number;
	/** outstanding_balance - total_paid, never below 0. */
	remaining_balance: number;
	/** Every loan payment, including ones scheduled after today. */
	scheduled_total: number;
	/**
	 * 'YYYY-MM-DD' of the payment that brings the total paid up to the
	 * balance; null if the payments don't cover it. On or before today means
	 * the loan is paid off (finished); later means the payoff is scheduled.
	 * Stored on the loan and kept up to date by `refreshLoansPaidOff`.
	 */
	paid_off_on: string | null;
	created_at: string;
}

/**
 * Loan columns plus the payment totals. Expects the loan as alias `l` and
 * `loanTotalsJoin` after it.
 */
const LOAN_COLUMNS = `
	l.id
	, l.name
	, l.principal_amount::float8 AS principal_amount
	, l.outstanding_balance::float8 AS outstanding_balance
	, l.annual_interest_rate::float8 AS annual_interest_rate
	, l.payment_amount::float8 AS payment_amount
	, p.paid::float8 AS total_paid
	, GREATEST(l.outstanding_balance - p.paid, 0)::float8 AS remaining_balance
	, p.scheduled::float8 AS scheduled_total
	, l.paid_off_on::text AS paid_off_on
	, l.created_at
`;

/**
 * Joins each loan `l` to its payment totals as `p`: paid (through today) and
 * scheduled (all, past and future).
 */
function loanTotalsJoin(accountId: string): SqlFragment {
	const sql = getSql();
	return sql`
		LEFT JOIN LATERAL (
			SELECT
				COALESCE(SUM(amount) FILTER (WHERE on_date <= current_date), 0) AS paid
				, COALESCE(SUM(amount), 0) AS scheduled
			FROM (${loanPaymentsThrough(accountId, loanScheduleHorizon())}) lp
			WHERE lp.loan_id = l.id
		) p ON true
	`;
}

/**
 * Sets `paid_off_on` on every loan of an account: the first date the running
 * total of its payments reaches its balance, or NULL if they don't. Run it
 * last, in the same transaction as any change to a loan or its payments.
 */
export function refreshLoansPaidOff(accountId: string): SqlFragment {
	const sql = getSql();
	return sql`
		UPDATE loans l
		SET paid_off_on = (
			SELECT MIN(r.on_date)
			FROM (
				SELECT
					on_date
					, SUM(amount) OVER (ORDER BY on_date ROWS UNBOUNDED PRECEDING)
						AS running
				FROM (${loanPaymentsThrough(accountId, loanScheduleHorizon())}) lp
				WHERE lp.loan_id = l.id
			) r
			WHERE r.running >= l.outstanding_balance
		)
		WHERE l.account_id = ${accountId}
	`;
}

/** Lists the active loans on one finance account. */
export async function getUserLoans(accountId: string): Promise<LoanRow[]> {
	const sql = getSql();
	return (await sql`
		SELECT ${sql.unsafe(LOAN_COLUMNS)}
		FROM loans l
		${loanTotalsJoin(accountId)}
		WHERE l.account_id = ${accountId}
			AND l.outstanding_balance > 0
		ORDER BY l.created_at, l.name
	`) as LoanRow[];
}

/** A loan's balance and the payments toward it, for `planLoanPayments`. */
export interface LoanPayments {
	name: string;
	/** The account's base currency, for messages. */
	currency: string;
	outstanding_balance: number;
	payments: LoanPayment[];
}

/**
 * Loads a loan's balance and its payments.
 *
 * @param accountId the account the loan must belong to
 * @param loanId the loan
 * @param excludeExpenseId an expense being saved, which the caller adds back
 *   with its new values
 * @returns the loan and its payments, or null if the loan isn't on this
 *   account
 */
export async function getLoanPayments({
	accountId,
	loanId,
	excludeExpenseId = null,
}: {
	accountId: string;
	loanId: string;
	excludeExpenseId?: string | null;
}): Promise<LoanPayments | null> {
	const sql = getSql();
	const rows = (await sql`
		SELECT
			l.name
			, fa.base_currency AS currency
			, l.outstanding_balance::float8 AS outstanding_balance
			, COALESCE((
				SELECT json_agg(json_build_object(
					'id', e.id
					, 'amount', e.amount::float8
					, 'occurredOn', e.occurred_on::text
					, 'frequency', e.frequency
					, 'endDate', e.end_date::text
				))
				FROM expenses e
				WHERE e.loan_id = l.id
					AND e.id IS DISTINCT FROM ${excludeExpenseId}::uuid
			), '[]'::json) AS payments
		FROM loans l
		JOIN finance_accounts fa ON fa.id = l.account_id
		WHERE l.id = ${loanId} AND l.account_id = ${accountId}
	`) as LoanPayments[];
	return rows[0] ?? null;
}

/** Description of the smaller last payment added to finish a loan. */
export const FINAL_PAYMENT_DESCRIPTION = "Final payment (pays off the loan)";

/**
 * Statements that apply `planLoanPayments` adjustments to a loan's payments:
 * stop repeating payments at the payoff, remove ones that would only start
 * after it, and add the smaller last payment if one is needed. Run them in
 * the same transaction as the change that called for them, after it, and
 * follow them with `refreshLoansPaidOff`.
 */
export function loanAdjustmentStatements(
	accountId: string,
	loanId: string,
	{ endDates, removed, finalPayment }: LoanPaymentAdjustments,
): SqlFragment[] {
	const sql = getSql();
	const statements: SqlFragment[] = [];
	if (endDates.length) {
		statements.push(sql`
			UPDATE expenses e
			SET end_date = v.end_date
			FROM jsonb_to_recordset(${JSON.stringify(
				endDates.map(({ id, endDate }) => ({ id, end_date: endDate })),
			)}::jsonb) AS v(id uuid, end_date date)
			WHERE e.id = v.id
				AND e.account_id = ${accountId}
				AND e.loan_id = ${loanId}::uuid
		`);
	}
	if (removed.length) {
		statements.push(sql`
			DELETE FROM expenses
			WHERE account_id = ${accountId}
				AND loan_id = ${loanId}::uuid
				AND id = ANY(${removed}::uuid[])
		`);
	}
	if (finalPayment) {
		// An ordinary one-off; copies the category and loan from its series.
		statements.push(sql`
			INSERT INTO expenses (
				account_id, amount, occurred_on, category, description,
				frequency, loan_id
			)
			SELECT
				account_id, ${finalPayment.amount}, ${finalPayment.occurredOn}::date,
				category, ${FINAL_PAYMENT_DESCRIPTION}, 'never', loan_id
			FROM expenses
			WHERE id = ${finalPayment.forId}::uuid
				AND account_id = ${accountId}
				AND loan_id = ${loanId}::uuid
		`);
	}
	return statements;
}

/**
 * Saves a loan and enforces the three-active-loan account limit.
 * db/init.sql adds the same limit as a trigger to cover concurrent
 * requests and writes outside the app.
 *
 * Renaming a loan also renames the category of its loan-payment expenses,
 * since that category is the loan's name. `adjustments` (from
 * planLoanPayments with the new balance) are applied in the same
 * transaction, and `paid_off_on` is recalculated.
 */
export async function upsertUserLoan({
	accountId,
	loanId,
	name,
	principalAmount,
	outstandingBalance,
	annualInterestRate,
	paymentAmount,
	adjustments,
}: {
	accountId: string;
	loanId?: string;
	name: string;
	principalAmount: number;
	outstandingBalance: number;
	annualInterestRate: number;
	paymentAmount: number;
	adjustments?: LoanPaymentAdjustments;
}): Promise<LoanRow | null> {
	const sql = getSql();
	const upsert = sql`
		WITH l AS (
			INSERT INTO loans (
				id, account_id, name, principal_amount, outstanding_balance,
				annual_interest_rate, payment_amount
			)
			VALUES (
				COALESCE(${loanId ?? null}::uuid, gen_random_uuid()),
				${accountId},
				${name},
				${principalAmount},
				${outstandingBalance},
				${annualInterestRate},
				${paymentAmount}
			)
			ON CONFLICT (id) DO UPDATE SET
				name = EXCLUDED.name,
				principal_amount = EXCLUDED.principal_amount,
				outstanding_balance = EXCLUDED.outstanding_balance,
				annual_interest_rate = EXCLUDED.annual_interest_rate,
				payment_amount = EXCLUDED.payment_amount
			WHERE loans.account_id = EXCLUDED.account_id
			RETURNING *
		)
		, renamed AS (
			UPDATE expenses e
			SET category = l.name
			FROM l
			WHERE e.loan_id = l.id
				AND e.category <> l.name
		)
		SELECT ${sql.unsafe(LOAN_COLUMNS)}
		FROM l
		${loanTotalsJoin(accountId)}
	`;
	const [rows] = (await sql.transaction([
		upsert,
		...(loanId && adjustments
			? loanAdjustmentStatements(accountId, loanId, adjustments)
			: []),
		refreshLoansPaidOff(accountId),
	])) as [LoanRow[], ...unknown[]];
	return rows[0] ?? null;
}

/**
 * Removes a loan belonging to the requested account. Its loan-payment
 * expenses are kept as ordinary expenses (the foreign key clears loan_id).
 */
export async function removeUserLoan({
	accountId,
	loanId,
}: {
	accountId: string;
	loanId: string;
}): Promise<{ id: string; name: string } | null> {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM loans
		WHERE account_id = ${accountId} AND id = ${loanId}
		RETURNING id, name
	`) as { id: string; name: string }[];
	return rows[0] ?? null;
}
