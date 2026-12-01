import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAccountAccess } from "#/database/accounts/queries.account-access";
import { revokeBusinessInvitation } from "#/database/accounts/queries.invitations";
import { authMiddleware } from "#/lib/auth/middleware";

/**
 * Revokes an unaccepted business invitation for an account manager.
 *
 * @returns An object confirming revocation.
 * @throws Error if the caller lacks management access or the invitation is missing.
 */
export const revokeBusinessInvitationFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ accountId: z.uuid(), invitationId: z.uuid() }))
	.handler(async ({ data, context }) => {
		await assertAccountAccess({
			userId: context.user.sub,
			accountId: data.accountId,
			roles: ["owner", "admin"],
		});
		const revoked = await revokeBusinessInvitation(data);
		if (!revoked) throw new Error("Invitation not found");
		return { revoked: true };
	});
