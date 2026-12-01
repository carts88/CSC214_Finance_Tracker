import { z } from "zod";
import { assetValuesSchema } from "#/database/assets/schemas.assets";
import {
	type Frequency,
	recurrenceFields,
	refineRecurrence,
} from "#/database/schemas.recurrence";

/**
 * A subscription is just a repeating expense in this category, with its name
 * stored as the description. It counts toward spending like any expense.
 */
export const SUBSCRIPTION_CATEGORY = "Subscriptions";

/** Whether an expense is a subscription (repeating, in the category above). */
export function isSubscription(expense: {
	category: string;
	frequency: Frequency;
}): boolean {
	return (
		expense.category === SUBSCRIPTION_CATEGORY && expense.frequency !== "never"
	);
}

/**
 * The editable fields of an expense. Shared by the expense form (client-side
 * validation) and `addExpenseFn` (server-side validation) so the two can't
 * drift apart.
 *
 * A repeating expense (frequency other than 'never') is one row standing for
 * the whole series: it recurs from `occurredOn` until `endDate`, or forever.
 */
export const expenseValuesSchema = refineRecurrence(
	z.object({
		/** Whole cents, e.g. $12.50 -> 1250. */
		amount: z
			.number()
			.int()
			.positive("Enter an amount greater than $0")
			.max(Number.MAX_SAFE_INTEGER),
		/** Calendar date as 'YYYY-MM-DD'. */
		occurredOn: z.iso.date("Pick a date"),
		category: z
			.string()
			.trim()
			.min(1, "Pick a category")
			.max(100, "Keep the category under 100 characters"),
		description: z
			.string()
			.trim()
			.max(500, "Keep the description under 500 characters")
			.nullish()
			.transform((value) => value || null),
		/**
		 * Set when the expense is a payment toward one of the account's loans.
		 * The server then stores the loan's name as the category. Each
		 * occurrence counts toward the loan's total paid from its date.
		 */
		loanId: z
			.uuid()
			.nullish()
			.transform((value) => value ?? null),
		...recurrenceFields,
	}),
);

export type ExpenseValues = z.input<typeof expenseValuesSchema>;

/**
 * Records a one-off purchase as an asset as well: the asset gets this name
 * and category, the expense's amount as its value (what was paid), the
 * expense's date as its acquired date, and the expense's description.
 * The two are saved together but aren't linked afterwards.
 */
export const expenseAssetSchema = assetValuesSchema.pick({
	name: true,
	category: true,
});

export type ExpenseAsset = z.input<typeof expenseAssetSchema>;

/**
 * The subscription form's fields. Saved as an expense with
 * `category = SUBSCRIPTION_CATEGORY` and `description = name`.
 */
export const subscriptionValuesSchema = refineRecurrence(
	z.object({
		name: z.string().trim().min(1, "Enter a subscription name").max(100),
		amount: z
			.number()
			.int()
			.positive("Enter an amount")
			.max(Number.MAX_SAFE_INTEGER),
		/** A subscription always repeats. */
		frequency: recurrenceFields.frequency.exclude(["never"]),
		/** First charge, as 'YYYY-MM-DD'. */
		occurredOn: z.iso.date("Pick the first charge date"),
		endDate: recurrenceFields.endDate,
	}),
);

export type SubscriptionValues = z.input<typeof subscriptionValuesSchema>;

/** Maps subscription form values to the expense they're stored as. */
export function subscriptionToExpense({
	name,
	...values
}: SubscriptionValues): ExpenseValues {
	return { ...values, category: SUBSCRIPTION_CATEGORY, description: name };
}

/** Suggested categories for the expense form's dropdown. */
export const EXPENSE_CATEGORIES = [
	"Housing",
	"Utilities",
	"Groceries",
	"Dining",
	"Transportation",
	"Health",
	"Insurance",
	"Entertainment",
	"Shopping",
	"Subscriptions",
	"Education",
	"Travel",
	"Other",
] as const;
