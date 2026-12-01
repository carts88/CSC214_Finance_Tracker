import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { setOpeningCashBalance } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Sets an account's opening cash balance in integer cents.
 *
 * @returns An object confirming the balance was updated.
 * @throws Error if the user lacks write access or the account does not exist.
 */
export const setOpeningCashBalanceFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(
		z.object({
			accountId: z.uuid(),
			amount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
		}),
	)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		if (!(await setOpeningCashBalance(data))) {
			throw new Error("Finance account not found");
		}
		return { updated: true };
	});
