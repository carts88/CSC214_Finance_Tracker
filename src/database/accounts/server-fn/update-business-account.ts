import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { updateBusinessAccount } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Updates a business account's name and base currency.
 *
 * @returns An object confirming the account was updated.
 * @throws Error if the caller lacks management access or the account does not exist.
 */
export const updateBusinessAccountFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(
		z.object({
			accountId: z.uuid(),
			name: z.string().trim().min(1).max(100),
			baseCurrency: z.string().regex(/^[A-Z]{3}$/),
		}),
	)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		if (!(await updateBusinessAccount(data))) {
			throw new Error("Business account not found");
		}
		return { updated: true };
	});
