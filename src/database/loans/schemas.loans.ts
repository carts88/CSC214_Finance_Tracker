import { z } from "zod";

const centsSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

/** Validates editable loan details, expressed as integer cents and rates. */
export const loanValuesSchema = z
	.object({
		name: z.string().trim().min(1, "Enter a loan name").max(100),
		principalAmount: centsSchema.positive("Enter the original loan amount"),
		// Loans at 0 are treated as paid off and hidden, so a new or edited
		// loan needs a balance to show up at all.
		outstandingBalance: centsSchema.positive(
			"Enter the balance before recorded payments",
		),
		annualInterestRate: z.number().min(0).max(1),
		paymentAmount: centsSchema.positive("Enter a monthly payment"),
	})
	.refine((loan) => loan.outstandingBalance <= loan.principalAmount, {
		path: ["outstandingBalance"],
		message: "Current balance cannot exceed the original loan amount",
	});

export type LoanValues = z.input<typeof loanValuesSchema>;
