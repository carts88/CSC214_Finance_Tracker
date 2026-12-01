import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { addAccountMember } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Adds an existing user to an account with the requested non-owner role.
 *
 * @returns The added member's account membership.
 * @throws Error if the caller lacks management access or the member cannot be added.
 */
export const addAccountMemberFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(
		z.object({
			accountId: z.uuid(),
			email: z.email().trim().max(254),
			role: z.enum(["admin", "member", "viewer"]),
		}),
	)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		return addAccountMember(data);
	});
