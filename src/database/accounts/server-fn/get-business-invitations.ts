import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { getBusinessInvitations } from "#/database/accounts/queries.invitations";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that lists invitations for account managers.
 *
 * @returns Outstanding invitations for the requested business account.
 * @throws Error if the user lacks owner or administrator access.
 */
export const getBusinessInvitationsFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		return getBusinessInvitations(data.accountId);
	});
