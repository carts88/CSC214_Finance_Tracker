import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { getUserGoals } from "#/database/goals/queries.goals";
import { authMiddleware } from "#/lib/auth/middleware";

const getGoalsInput = z.object({
	accountId: z.uuid(),
});

/**
 * Authenticated server function that lists goals and contributions for an account.
 *
 * @returns The account's savings goals and related contribution data.
 * @throws Error if the user is not authorized to access the account.
 */
export const getGoalsFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator(getGoalsInput)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
		});
		return getUserGoals({ accountId: data.accountId });
	});
