import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { upsertUserExpense } from "#/database/expenses/queries.expenses";
import {
	expenseAssetSchema,
	expenseValuesSchema,
} from "#/database/expenses/schemas.expenses";
import { getLoanPayments } from "#/database/loans/queries.loans";
import { authMiddleware } from "#/lib/auth/middleware";
import {
	type LoanPaymentAdjustments,
	planLoanPayments,
} from "#/lib/loan-payments";
import { formatCents } from "#/lib/utils/formatters/currency";
import { formatDate } from "#/lib/utils/formatters/dates";

const addExpenseInput = expenseValuesSchema.extend({
	accountId: z.uuid(),
	/** Pass an existing expense's id to edit it instead of creating a new one. */
	expenseId: z.uuid().optional(),
	/**
	 * Also records the purchase as an asset worth what was paid. Only for a
	 * new one-off expense that isn't a loan payment.
	 */
	asset: expenseAssetSchema.nullish(),
});

export type AddExpenseInput = z.input<typeof addExpenseInput>;

/**
 * Creates an expense on a finance account, or edits one when `expenseId` is
 * given. Requires an owner, admin, or member role on the account.
 *
 * A loan payment (`loanId` set) can be at most what's left on the loan on
 * its date. Once the loan is paid off, its repeating payments stop (see
 * planLoanPayments), including this one.
 *
 * With `asset`, a new asset is created in the same transaction, valued at
 * the amount paid and acquired on the expense's date.
 */
export const addExpenseFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(addExpenseInput)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});

		if (data.asset) {
			if (data.expenseId) {
				throw new Error("Only a new expense can be added as an asset");
			}
			if (data.frequency !== "never" || data.loanId) {
				throw new Error(
					"Only a one-off purchase that isn't a loan payment can be added as an asset",
				);
			}
		}

		// Known up front so the loan plan can refer to a new expense.
		const id = data.expenseId ?? crypto.randomUUID();
		let values = data;
		let loanAdjustments: LoanPaymentAdjustments | undefined;
		if (data.loanId) {
			const loan = await getLoanPayments({
				accountId: data.accountId,
				loanId: data.loanId,
				excludeExpenseId: id,
			});
			if (!loan) throw new Error("That loan no longer exists");

			const payment = {
				id,
				amount: data.amount,
				occurredOn: data.occurredOn,
				frequency: data.frequency,
				endDate: data.endDate,
			};
			const plan = planLoanPayments(
				loan.outstanding_balance,
				[...loan.payments, payment],
				id,
			);
			if (!plan.ok) {
				const money = (cents: number) => formatCents(cents, loan.currency);
				throw new Error(
					plan.reason === "blocked"
						? `This would pay off ${loan.name} before the ${money(plan.blocking.amount)} payment on ${formatDate(plan.blocking.occurredOn)}. Lower or remove that payment first.`
						: plan.max === 0
							? `${loan.name} is already paid off by ${formatDate(data.occurredOn)}.`
							: `A payment toward ${loan.name} on ${formatDate(data.occurredOn)} can be at most ${money(plan.max)}, the balance left by then.`,
				);
			}
			// This payment's own end date, if paying off the loan stops it.
			const ownEnd = plan.endDates.find((end) => end.id === id);
			if (ownEnd) values = { ...data, endDate: ownEnd.endDate };
			loanAdjustments = {
				...plan,
				endDates: plan.endDates.filter((end) => end.id !== id),
			};
		}

		const expense = await upsertUserExpense({
			...values,
			expenseId: id,
			loanAdjustments,
		});
		// null means `expenseId` belongs to a different account, or `loanId`
		// isn't a loan on this account (e.g. it was deleted meanwhile).
		if (!expense) {
			throw new Error(
				data.loanId ? "That loan no longer exists" : "Expense not found",
			);
		}
		return expense;
	});
