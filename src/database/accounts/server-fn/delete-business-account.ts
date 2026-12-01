import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { deleteBusinessAccount } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Deletes a business account after verifying that the caller owns it.
 *
 * @returns An object confirming deletion.
 * @throws Error if the caller is not the owner or the account does not exist.
 */
export const deleteBusinessAccountFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner"],
		});
		if (
			!(await deleteBusinessAccount({
				accountId: data.accountId,
				userId: context.user.sub,
			}))
		) {
			throw new Error("Business account not found");
		}
		return { deleted: true };
	});
