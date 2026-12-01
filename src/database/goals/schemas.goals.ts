import { z } from "zod";

/** Validates savings goal values and disallows two contribution plans at once. */
export const goalValuesSchema = z
	.object({
		name: z
			.string()
			.trim()
			.min(1, "Enter a goal name")
			.max(100, "Keep the name under 100 characters"),
		currentAmount: z
			.number()
			.int()
			.nonnegative("Current saved cannot be negative")
			.max(Number.MAX_SAFE_INTEGER),
		targetAmount: z
			.number()
			.int()
			.positive("Enter a target greater than $0")
			.max(Number.MAX_SAFE_INTEGER),
		deadline: z
			.union([z.iso.date("Pick a valid date"), z.literal("")])
			.nullable()
			.optional()
			.transform((value) => value || null),
		monthlyContribution: z
			.number()
			.int()
			.nonnegative()
			.max(Number.MAX_SAFE_INTEGER),
		incomePercentage: z.number().min(0).max(100),
	})
	.refine(
		(goal) => !(goal.monthlyContribution > 0 && goal.incomePercentage > 0),
		{
			path: ["monthlyContribution"],
			message: "Choose either a fixed monthly amount or a percentage of income",
		},
	);

export type GoalValues = z.input<typeof goalValuesSchema>;

/** Validates a positive manual savings contribution in integer cents. */
export const manualContributionSchema = z.object({
	amount: z
		.number()
		.int()
		.positive("Enter a contribution greater than $0")
		.max(Number.MAX_SAFE_INTEGER),
});

export type ManualContributionValues = z.input<typeof manualContributionSchema>;
