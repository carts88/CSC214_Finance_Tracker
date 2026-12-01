import { createServerFn } from "@tanstack/react-start";
import { accountBackupSchema } from "#/database/accounts/schemas.account-backup";
import { getSql } from "#/database/client";
import { SUBSCRIPTION_CATEGORY } from "#/database/expenses/schemas.expenses";
import { refreshLoansPaidOff } from "#/database/loans/queries.loans";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Restores validated backup data as new accounts owned by the signed-in user.
 *
 * @returns The identifiers and names of the restored accounts.
 * @throws Error if the backup is invalid or the database transaction fails.
 */
export const restoreAccountBackupFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(accountBackupSchema)
	.handler(async ({ data, context }) => {
		const sql = getSql();
		const statements = [];
		const restoredAccounts: { id: string; name: string }[] = [];

		for (const dataSet of data.accounts) {
			const accountId = crypto.randomUUID();
			const restoredName = `Restored - ${dataSet.account.name}`;
			restoredAccounts.push({ id: accountId, name: restoredName });

			statements.push(sql`
				INSERT INTO finance_accounts (
					id, name, type, base_currency, opening_cash_balance
				)
				VALUES (
					${accountId}::uuid,
					${restoredName},
					${dataSet.account.type},
					${dataSet.account.base_currency},
					${dataSet.account.opening_cash_balance}
				)
			`);
			statements.push(sql`
				INSERT INTO account_members (user_id, account_id, role, status)
				VALUES (${context.user.sub}::uuid, ${accountId}::uuid, 'owner', 'active')
			`);

			if (dataSet.incomes.length) {
				statements.push(sql`
					INSERT INTO incomes (
						account_id, amount, occurred_on, source, frequency, end_date
					)
					SELECT
						${accountId}::uuid, amount, occurred_on, source, frequency, end_date
					FROM jsonb_to_recordset(${JSON.stringify(dataSet.incomes)}::jsonb)
						AS item(amount bigint, occurred_on date, source text,
							frequency recurrence_frequency, end_date date)
				`);
			}
			// Loans get new ids; loan payments (expenses) are re-linked to them,
			// so loans are inserted first.
			const loanIds = new Map(
				dataSet.loans.map((loan) => [loan.id, crypto.randomUUID()]),
			);
			if (dataSet.loans.length) {
				const loans = dataSet.loans.map((loan) => ({
					...loan,
					id: loanIds.get(loan.id),
				}));
				statements.push(sql`
					INSERT INTO loans (
						id, account_id, name, principal_amount, outstanding_balance,
						annual_interest_rate, payment_amount
					)
					SELECT
						id, ${accountId}::uuid, name, principal_amount, outstanding_balance,
						annual_interest_rate, payment_amount
					FROM jsonb_to_recordset(${JSON.stringify(loans)}::jsonb)
						AS item(id uuid, name text, principal_amount bigint,
							outstanding_balance bigint, annual_interest_rate numeric,
							payment_amount bigint)
				`);
			}
			if (dataSet.expenses.length) {
				const expenses = dataSet.expenses.map((expense) => ({
					...expense,
					loan_id: expense.loan_id ? loanIds.get(expense.loan_id) : null,
				}));
				statements.push(sql`
					INSERT INTO expenses (
						account_id, amount, occurred_on, category, description,
						frequency, end_date, loan_id
					)
					SELECT
						${accountId}::uuid, amount, occurred_on, category, description,
						frequency, end_date, loan_id
					FROM jsonb_to_recordset(${JSON.stringify(expenses)}::jsonb)
						AS item(amount bigint, occurred_on date, category text,
							description text, frequency recurrence_frequency, end_date date,
							loan_id uuid)
				`);
			}
			if (dataSet.assets.length) {
				statements.push(sql`
					INSERT INTO assets (
						account_id, name, value, category, description, acquired_on
					)
					SELECT
						${accountId}::uuid, name, value, category, description, acquired_on
					FROM jsonb_to_recordset(${JSON.stringify(dataSet.assets)}::jsonb)
						AS item(name text, value bigint, category text, description text,
							acquired_on date)
				`);
			}
			// Older backups list subscriptions separately; store them as
			// repeating expenses in the 'Subscriptions' category.
			if (dataSet.subscriptions.length) {
				statements.push(sql`
					INSERT INTO expenses (
						account_id, amount, occurred_on, category, description,
						frequency, end_date
					)
					SELECT
						${accountId}::uuid, amount,
						CASE WHEN status = 'cancelled'
							THEN LEAST(next_renewal, current_date)
							ELSE next_renewal
						END,
						${SUBSCRIPTION_CATEGORY}, name, frequency,
						CASE WHEN status = 'cancelled'
							THEN LEAST(next_renewal, current_date)
						END
					FROM jsonb_to_recordset(${JSON.stringify(dataSet.subscriptions)}::jsonb)
						AS item(name text, amount bigint, frequency recurrence_frequency,
							status text, next_renewal date)
				`);
			}

			// Loans' paid_off_on, from the restored payments.
			statements.push(refreshLoansPaidOff(accountId));

			const goalIds = new Map(
				dataSet.goals.map((goal) => [goal.id, crypto.randomUUID()]),
			);
			if (dataSet.goals.length) {
				const goals = dataSet.goals.map((goal) => ({
					id: goalIds.get(goal.id),
					name: goal.name,
					current_amount: goal.current_amount,
					target_amount: goal.target_amount,
					monthly_contribution: goal.monthly_contribution,
					income_percentage: goal.income_percentage,
					contribution_started_on: goal.contribution_started_on,
					deadline: goal.deadline,
				}));
				statements.push(sql`
					INSERT INTO goals (
						id, account_id, name, current_amount, target_amount,
						monthly_contribution, income_percentage,
						contribution_started_on, deadline
					)
					SELECT id, ${accountId}::uuid, name, current_amount, target_amount,
						monthly_contribution, income_percentage,
						contribution_started_on, deadline
					FROM jsonb_to_recordset(${JSON.stringify(goals)}::jsonb)
						AS item(id uuid, name text, current_amount bigint, target_amount bigint,
							monthly_contribution bigint, income_percentage numeric,
							contribution_started_on date, deadline date)
				`);
			}
			if (dataSet.savings_contributions.length) {
				const contributions = dataSet.savings_contributions.map((entry) => ({
					...entry,
					goal_id: goalIds.get(entry.goal_id),
				}));
				statements.push(sql`
					INSERT INTO savings_contributions (
						goal_id, amount, contributed_on, source, period_month
					)
					SELECT goal_id, amount, contributed_on, source, period_month
					FROM jsonb_to_recordset(${JSON.stringify(contributions)}::jsonb)
						AS item(goal_id uuid, amount bigint, contributed_on date,
							source contribution_source, period_month date)
				`);
			}
		}

		await sql.transaction(statements);
		return { restoredAccounts };
	});
