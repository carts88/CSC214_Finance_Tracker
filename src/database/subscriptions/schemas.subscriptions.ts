import { z } from "zod";
import type { Frequency } from "#/database/schemas.recurrence";

const SUBSCRIPTION_FREQUENCIES = [
	"daily",
	"weekly",
	"biweekly",
	"monthly",
	"every_2_months",
	"every_3_months",
	"every_4_months",
	"every_6_months",
	"yearly",
] as const satisfies readonly Frequency[];

export type SubscriptionFrequency = (typeof SUBSCRIPTION_FREQUENCIES)[number];

/** Validates subscription details, including recurrence and next renewal date. */
export const subscriptionValuesSchema = z.object({
	name: z.string().trim().min(1, "Enter a subscription name").max(100),
	amount: z
		.number()
		.int()
		.positive("Enter an amount")
		.max(Number.MAX_SAFE_INTEGER),
	frequency: z.enum(SUBSCRIPTION_FREQUENCIES),
	nextRenewal: z.iso.date("Pick the next renewal date"),
});

export type SubscriptionValues = z.input<typeof subscriptionValuesSchema>;
