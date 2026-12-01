import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { getAccountMembers } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that lists members for account managers.
 *
 * @returns The account's membership records.
 * @throws Error if the user lacks owner or administrator access.
 */
export const getAccountMembersFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		return getAccountMembers(data.accountId);
	});
