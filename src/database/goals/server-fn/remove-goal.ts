import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { removeUserGoal } from "#/database/goals/queries.goals";
import { authMiddleware } from "#/lib/auth/middleware";

const removeGoalInput = z.object({
	accountId: z.uuid(),
	goalId: z.uuid(),
});

/**
 * Authenticated server function that removes a savings goal.
 *
 * @returns The removed goal record.
 * @throws Error if the user lacks write access or the goal does not exist.
 */
export const removeGoalFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(removeGoalInput)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		const goal = await removeUserGoal(data);
		if (!goal) throw new Error("Goal not found");
		return goal;
	});
