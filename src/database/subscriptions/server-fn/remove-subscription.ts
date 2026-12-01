import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { removeUserSubscription } from "#/database/subscriptions/queries.subscriptions";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that permanently removes a subscription.
 *
 * @returns The removed subscription record.
 * @throws Error if the user lacks write access or the subscription does not exist.
 */
export const removeSubscriptionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid(), subscriptionId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		const subscription = await removeUserSubscription(data);
		if (!subscription) throw new Error("Subscription not found");
		return subscription;
	});
