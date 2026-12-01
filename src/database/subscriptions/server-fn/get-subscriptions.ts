import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { getUserSubscriptions } from "#/database/subscriptions/queries.subscriptions";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that lists subscriptions for an account.
 *
 * @returns The account's subscription records.
 * @throws Error if the user is not authorized to access the account.
 */
export const getSubscriptionsFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
		});
		return getUserSubscriptions(data.accountId);
	});
