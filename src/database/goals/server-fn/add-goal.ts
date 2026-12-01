import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { upsertUserGoal } from "#/database/goals/queries.goals";
import { goalValuesSchema } from "#/database/goals/schemas.goals";
import { authMiddleware } from "#/lib/auth/middleware";

const addGoalInput = goalValuesSchema.extend({
	accountId: z.uuid(),
	goalId: z.uuid().optional(),
});

/**
 * Authenticated server function that creates or updates an account savings goal.
 *
 * @returns The saved goal record.
 * @throws Error if the user lacks write access or the requested goal is missing.
 */
export const addGoalFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(addGoalInput)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		const goal = await upsertUserGoal(data);
		if (!goal) throw new Error("Goal not found");
		return goal;
	});
