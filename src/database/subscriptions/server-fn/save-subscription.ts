import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { upsertUserSubscription } from "#/database/subscriptions/queries.subscriptions";
import { subscriptionValuesSchema } from "#/database/subscriptions/schemas.subscriptions";
import { authMiddleware } from "#/lib/auth/middleware";

const inputSchema = subscriptionValuesSchema.extend({
	accountId: z.uuid(),
	subscriptionId: z.uuid().optional(),
});

/**
 * Authenticated server function that creates or updates an account subscription.
 *
 * @returns The saved subscription record.
 * @throws Error if the user lacks write access or the requested subscription is missing.
 */
export const saveSubscriptionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(inputSchema)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		const subscription = await upsertUserSubscription(data);
		if (!subscription) throw new Error("Subscription not found");
		return subscription;
	});
