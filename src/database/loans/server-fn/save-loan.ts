import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import {
	getLoanPayments,
	upsertUserLoan,
} from "#/database/loans/queries.loans";
import { loanValuesSchema } from "#/database/loans/schemas.loans";
import { authMiddleware } from "#/lib/auth/middleware";
import {
	type LoanPaymentAdjustments,
	planLoanPayments,
} from "#/lib/loan-payments";
import { formatCents } from "#/lib/utils/formatters/currency";
import { formatDate } from "#/lib/utils/formatters/dates";

const inputSchema = loanValuesSchema.extend({
	accountId: z.uuid(),
	loanId: z.uuid().optional(),
});

/**
 * Authenticated server function that creates or updates an account loan.
 *
 * Editing a loan re-fits its payments to the new balance: repeating payments
 * stop once it's paid off (see planLoanPayments).
 *
 * @returns The saved loan record.
 * @throws Error if the user lacks write access, the requested loan is missing,
 *   or the loan's one-off payments add up to more than the new balance.
 */
export const saveLoanFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(inputSchema)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});

		let adjustments: LoanPaymentAdjustments | undefined;
		if (data.loanId) {
			const loan = await getLoanPayments({
				accountId: data.accountId,
				loanId: data.loanId,
			});
			if (loan) {
				const plan = planLoanPayments(
					data.outstandingBalance,
					loan.payments,
					null,
				);
				if (!plan.ok) {
					// Only one-offs can't be trimmed, so that's what's in the way.
					const blocking = plan.reason === "blocked" ? plan.blocking : null;
					throw new Error(
						blocking
							? `Loan payments toward ${loan.name} would add up to more than this balance, starting with the ${formatCents(blocking.amount, loan.currency)} payment on ${formatDate(blocking.occurredOn)}. Lower or remove that payment first.`
							: `Loan payments toward ${loan.name} add up to more than this balance.`,
					);
				}
				adjustments = plan;
			}
		}

		const loan = await upsertUserLoan({ ...data, adjustments });
		if (!loan) throw new Error("Loan not found");
		return loan;
	});
