import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { removeAccountMember } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Removes a member from an account, while protecting its owner membership.
 *
 * @returns An object confirming removal.
 * @throws Error if the caller lacks management access or the member cannot be removed.
 */
export const removeAccountMemberFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid(), userId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		if (!(await removeAccountMember(data))) {
			throw new Error(
				"Member not found or the account owner cannot be removed",
			);
		}
		return { removed: true };
	});
