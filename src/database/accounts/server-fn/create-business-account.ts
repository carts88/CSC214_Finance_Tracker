import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createBusinessAccount } from "#/database/accounts/queries.accounts";
import { authMiddleware } from "#/lib/auth/middleware";

const inputSchema = z.object({
	name: z.string().trim().min(1).max(100),
	baseCurrency: z.string().regex(/^[A-Z]{3}$/),
	legalName: z.string().trim().max(150).nullish(),
	taxId: z.string().trim().max(80).nullish(),
});

/**
 * Authenticated server function that creates a business account for its owner.
 *
 * @returns The created business account.
 * @throws Error if account details are invalid or creation fails.
 */
export const createBusinessAccountFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(inputSchema)
	.handler(({ data, context }) =>
		createBusinessAccount({ ...data, userId: context.user.sub }),
	);
