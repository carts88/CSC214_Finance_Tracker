import { createServerFn } from "@tanstack/react-start";
import { upsertUserProfile } from "#/database/profiles/queries.profiles";
import { profileValuesSchema } from "#/database/profiles/schemas.profiles";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that saves the current user's profile details.
 *
 * @returns The saved profile record.
 * @throws Error if the supplied profile values fail validation or persistence.
 */
export const saveMyProfileFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(profileValuesSchema)
	.handler(async ({ data, context }) =>
		upsertUserProfile(context.user.sub, data),
	);
