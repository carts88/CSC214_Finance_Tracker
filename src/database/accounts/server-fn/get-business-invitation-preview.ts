import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getBusinessInvitationPreview } from "#/database/accounts/queries.invitations";
import { authMiddleware } from "#/lib/auth/middleware";

/** Authenticated server function that previews an invitation for its recipient. */
export const getBusinessInvitationPreviewFn = createServerFn({
	method: "GET",
})
	.middleware([authMiddleware])
	.validator(z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }))
	.handler(async ({ data, context }) =>
		getBusinessInvitationPreview({
			token: data.token,
			userId: context.user.sub,
		}),
	);
