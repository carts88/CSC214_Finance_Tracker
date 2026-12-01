import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	assertAccountAccess,
	WRITE_ROLES,
} from "#/database/accounts/queries.account-access";
import { addManualSavingsContribution } from "#/database/goals/queries.goals";
import { manualContributionSchema } from "#/database/goals/schemas.goals";
import { authMiddleware } from "#/lib/auth/middleware";

const addContributionInput = manualContributionSchema.extend({
	accountId: z.uuid(),
	goalId: z.uuid(),
});

/**
 * Authenticated server function that adds a manual contribution to a goal.
 *
 * @returns The created savings contribution.
 * @throws Error if the user lacks write access or the contribution is invalid.
 */
export const addContributionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(addContributionInput)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: WRITE_ROLES,
		});
		return addManualSavingsContribution(data);
	});
