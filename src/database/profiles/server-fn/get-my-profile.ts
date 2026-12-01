import { createServerFn } from "@tanstack/react-start";
import { getUserProfile } from "#/database/profiles/queries.profiles";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that loads the current user's profile details.
 *
 * @returns The saved profile record, or null if no profile exists.
 */
export const getMyProfileFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(async ({ context }) => getUserProfile(context.user.sub));
