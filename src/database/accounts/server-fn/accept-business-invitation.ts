import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { acceptBusinessInvitation } from "#/database/accounts/queries.invitations";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that accepts an invitation for the current user.
 *
 * @returns The joined business account's identifier and name.
 * @throws Error if the invitation is invalid, expired, used, or already accepted.
 */
export const acceptBusinessInvitationFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }))
	.handler(async ({ data, context }) =>
		acceptBusinessInvitation({
			token: data.token,
			userId: context.user.sub,
		}),
	);
