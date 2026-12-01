import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { cancelUserSubscription } from "#/database/subscriptions/queries.subscriptions";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that cancels an active account subscription.
 *
 * @returns The canceled subscription record.
 * @throws Error if the user lacks write access or the subscription is not active.
 */
export const cancelSubscriptionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid(), subscriptionId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		const subscription = await cancelUserSubscription(data);
		if (!subscription) throw new Error("Active subscription not found");
		return subscription;
	});
