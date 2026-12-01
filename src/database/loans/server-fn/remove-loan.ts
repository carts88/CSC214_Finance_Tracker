import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { removeUserLoan } from "#/database/loans/queries.loans";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that removes a loan from an account.
 *
 * @returns The removed loan record.
 * @throws Error if the user lacks write access or the loan does not exist.
 */
export const removeLoanFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid(), loanId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		const loan = await removeUserLoan(data);
		if (!loan) throw new Error("Loan not found");
		return loan;
	});
