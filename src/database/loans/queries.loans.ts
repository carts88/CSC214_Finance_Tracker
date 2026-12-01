import { getSql } from "#/database/client";

export interface LoanRow {
	id: string;
	name: string;
	principal_amount: number;
	outstanding_balance: number;
	annual_interest_rate: number;
	payment_amount: number;
	created_at: string;
}

const LOAN_COLUMNS = `
	id
	, name
	, principal_amount::float8 AS principal_amount
	, outstanding_balance::float8 AS outstanding_balance
	, annual_interest_rate::float8 AS annual_interest_rate
	, payment_amount::float8 AS payment_amount
	, created_at
`;

/** Lists the active loans on one finance account. */
export async function getUserLoans(accountId: string): Promise<LoanRow[]> {
	const sql = getSql();
	return (await sql`
		SELECT ${sql.unsafe(LOAN_COLUMNS)}
		FROM loans
		WHERE account_id = ${accountId}
			AND outstanding_balance > 0
		ORDER BY created_at, name
	`) as LoanRow[];
}

/**
 * Saves a loan and enforces the three-active-loan account limit.
 * The database migration adds the same limit as a trigger to cover concurrent
 * requests and writes outside the app.
 */
export async function upsertUserLoan({
	accountId,
	loanId,
	name,
	principalAmount,
	outstandingBalance,
	annualInterestRate,
	paymentAmount,
}: {
	accountId: string;
	loanId?: string;
	name: string;
	principalAmount: number;
	outstandingBalance: number;
	annualInterestRate: number;
	paymentAmount: number;
}): Promise<LoanRow | null> {
	const sql = getSql();
	const rows = (await sql`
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
		RETURNING ${sql.unsafe(LOAN_COLUMNS)}
	`) as LoanRow[];
	return rows[0] ?? null;
}

/** Removes a loan belonging to the requested account. */
export async function removeUserLoan({
	accountId,
	loanId,
}: {
	accountId: string;
	loanId: string;
}): Promise<LoanRow | null> {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM loans
		WHERE account_id = ${accountId} AND id = ${loanId}
		RETURNING ${sql.unsafe(LOAN_COLUMNS)}
	`) as LoanRow[];
	return rows[0] ?? null;
}
