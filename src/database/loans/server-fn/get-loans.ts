import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { getUserLoans } from "#/database/loans/queries.loans";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that lists loans belonging to an account.
 *
 * @returns The account's loan records.
 * @throws Error if the user is not authorized to access the account.
 */
export const getLoansFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
		});
		return getUserLoans(data.accountId);
	});
