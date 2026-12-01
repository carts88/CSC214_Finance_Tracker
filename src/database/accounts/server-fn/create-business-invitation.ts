import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import {
	createBusinessInvitation,
	createInvitationToken,
} from "#/database/accounts/queries.invitations";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Authenticated server function that creates a time-limited invitation link.
 *
 * @returns Invitation details and the one-time raw token for the link.
 * @throws Error if the caller lacks invitation permissions or the address already has access.
 */
export const createBusinessInvitationFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(
		z.object({
			accountId: z.uuid(),
			email: z.email().trim().max(254),
			role: z.enum(["admin", "member", "viewer"]),
		}),
	)
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		const { token, tokenHash } = createInvitationToken();
		const invitation = await createBusinessInvitation({
			...data,
			inviterId: context.user.sub,
			tokenHash,
		});
		return { ...invitation, token };
	});
