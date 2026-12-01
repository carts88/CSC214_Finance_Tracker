import { z } from "zod";
import { FREQUENCIES } from "#/database/schemas.recurrence";
import { currencySchema } from "#/lib/currency";

const uuid = z.uuid();
const money = z.number().int().safe().nonnegative();
const positiveMoney = money.positive();
const date = z.iso.date();
const nullableDate = date.nullable();
const timestamps = z.object({
	created_at: z.string().max(100).optional(),
});

const accountSchema = z.object({
	id: uuid,
	name: z.string().trim().min(1).max(200),
	type: z.enum(["personal", "business"]),
	base_currency: currencySchema,
	opening_cash_balance: money,
});

const incomeSchema = timestamps.extend({
	id: uuid,
	account_id: uuid,
	amount: positiveMoney,
	occurred_on: date,
	source: z.string().trim().min(1).max(200),
	frequency: z.enum(
		FREQUENCIES.map((frequency) => frequency.value) as [
			(typeof FREQUENCIES)[number]["value"],
			...(typeof FREQUENCIES)[number]["value"][],
		],
	),
	end_date: nullableDate,
});

const expenseSchema = timestamps.extend({
	id: uuid,
	account_id: uuid,
	amount: positiveMoney,
	occurred_on: date,
	category: z.string().trim().min(1).max(200),
	description: z.string().nullable(),
	frequency: incomeSchema.shape.frequency,
	end_date: nullableDate,
	/** The loan this expense pays toward; absent in older backups. */
	loan_id: uuid.nullish(),
});

const assetSchema = timestamps.extend({
	id: uuid,
	account_id: uuid,
	name: z.string().trim().min(1).max(200),
	value: money,
	category: z.string().trim().min(1).max(100),
	description: z.string().nullable(),
	acquired_on: date,
});

const loanSchema = timestamps.extend({
	id: uuid,
	account_id: uuid,
	name: z.string().trim().min(1).max(200),
	principal_amount: positiveMoney,
	outstanding_balance: money,
	annual_interest_rate: z.number().finite().min(0).max(999.9999),
	payment_amount: positiveMoney,
});

/**
 * Subscriptions from backups made before they became repeating expenses.
 * Restored as expenses in the Subscriptions category.
 */
const legacySubscriptionSchema = timestamps.extend({
	id: uuid,
	account_id: uuid,
	name: z.string().trim().min(1).max(200),
	amount: positiveMoney,
	frequency: incomeSchema.shape.frequency.refine(
		(frequency) => frequency !== "never",
	),
	status: z.enum(["active", "cancelled"]),
	next_renewal: date,
});

const goalSchema = timestamps.extend({
	id: uuid,
	account_id: uuid,
	name: z.string().trim().min(1).max(100),
	current_amount: money,
	target_amount: positiveMoney,
	monthly_contribution: positiveMoney.nullable(),
	income_percentage: z.number().finite().positive().max(100).nullable(),
	contribution_started_on: nullableDate,
	deadline: nullableDate,
});

const contributionSchema = timestamps.extend({
	id: uuid,
	goal_id: uuid,
	amount: positiveMoney,
	contributed_on: date,
	source: z.enum(["manual", "automatic"]),
	period_month: nullableDate,
});

const accountDataSchema = z.object({
	account: accountSchema,
	incomes: z.array(incomeSchema).max(5000),
	expenses: z.array(expenseSchema).max(5000),
	assets: z.array(assetSchema).max(5000),
	loans: z.array(loanSchema).max(5000),
	/** Only in older backups; newer ones keep subscriptions in `expenses`. */
	subscriptions: z.array(legacySubscriptionSchema).max(5000).default([]),
	goals: z.array(goalSchema).max(5000),
	savings_contributions: z.array(contributionSchema).max(5000),
});

/** Validates versioned account backups and their linked financial records. */
export const accountBackupSchema = z
	.object({
		version: z.literal(1),
		exportedAt: z.string().max(100).optional(),
		preferences: z.unknown().optional(),
		accounts: z.array(accountDataSchema).min(1).max(20),
	})
	.superRefine((backup, ctx) => {
		const totalRecords = backup.accounts.reduce(
			(total, account) =>
				total +
				account.incomes.length +
				account.expenses.length +
				account.assets.length +
				account.loans.length +
				account.subscriptions.length +
				account.goals.length +
				account.savings_contributions.length,
			0,
		);
		if (totalRecords > 20_000) {
			ctx.addIssue({
				code: "custom",
				message: "A backup can contain at most 20,000 financial records.",
				path: ["accounts"],
			});
		}

		for (const [index, account] of backup.accounts.entries()) {
			const loanIds = new Set(account.loans.map((loan) => loan.id));
			if (
				account.expenses.some(
					(expense) => expense.loan_id && !loanIds.has(expense.loan_id),
				)
			) {
				ctx.addIssue({
					code: "custom",
					message: "A loan payment refers to a missing loan.",
					path: ["accounts", index, "expenses"],
				});
			}

			const goalIds = new Set(account.goals.map((goal) => goal.id));
			if (
				account.savings_contributions.some(
					(contribution) => !goalIds.has(contribution.goal_id),
				)
			) {
				ctx.addIssue({
					code: "custom",
					message: "A savings contribution refers to a missing goal.",
					path: ["accounts", index, "savings_contributions"],
				});
			}
		}
	});

export type AccountBackup = z.infer<typeof accountBackupSchema>;
