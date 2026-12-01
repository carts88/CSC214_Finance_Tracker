import { z } from "zod";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldGroup } from "#/components/ui/field";
import type { LoanRow } from "#/database/loans/queries.loans";
import { useSaveLoan } from "#/hooks/loans/use-loans";
import { useMoney } from "#/hooks/use-money";

const loanFormSchema = z
	.object({
		name: z.string().trim().min(1, "Enter a loan name").max(100),
		principalAmount: z.number().int().positive("Enter the original amount"),
		outstandingBalance: z
			.number()
			.int()
			.positive("Enter the balance before recorded payments"),
		annualInterestRatePercent: z.number().min(0).max(100),
		paymentAmount: z.number().int().positive("Enter a monthly payment"),
	})
	.refine((loan) => loan.outstandingBalance <= loan.principalAmount, {
		path: ["outstandingBalance"],
		message: "Current balance cannot exceed the original loan amount",
	});

type LoanFormValues = z.input<typeof loanFormSchema>;

interface LoanFormProps {
	accountId: string;
	currency: string;
	loan?: LoanRow;
	onSaved: () => void;
}

/** Creates or updates a loan and its payoff assumptions. */
export function LoanForm({
	accountId,
	currency,
	loan,
	onSaved,
}: LoanFormProps) {
	const saveLoan = useSaveLoan(accountId);
	const money = useMoney(currency);
	const form = useAppForm({
		defaultValues: {
			name: loan?.name ?? "",
			principalAmount: loan?.principal_amount ?? 0,
			outstandingBalance: loan?.outstanding_balance ?? 0,
			annualInterestRatePercent: (loan?.annual_interest_rate ?? 0) * 100,
			paymentAmount: loan?.payment_amount ?? 0,
		} satisfies LoanFormValues,
		validators: { onSubmit: loanFormSchema },
		onSubmit: async ({ value, formApi }) => {
			await saveLoan.mutateAsync({
				name: value.name,
				principalAmount: value.principalAmount,
				outstandingBalance: value.outstandingBalance,
				annualInterestRate: value.annualInterestRatePercent / 100,
				paymentAmount: value.paymentAmount,
				loanId: loan?.id,
			});
			if (!loan) formApi.reset();
			onSaved();
		},
	});

	return (
		<form.AppForm>
			<form.Form>
				<FieldGroup>
					<form.AppField name="name">
						{(field) => <field.TextField label="Loan name" />}
					</form.AppField>
					<form.AppField name="principalAmount">
						{(field) => (
							<field.CurrencyField
								currency={currency}
								label="Original loan amount"
							/>
						)}
					</form.AppField>
					<form.AppField name="outstandingBalance">
						{(field) => (
							<field.CurrencyField
								currency={currency}
								label="Balance before recorded payments"
								description={
									loan && loan.total_paid > 0
										? `Loan payment expenses come off this automatically. ${money.format(loan.total_paid)} paid so far leaves ${money.format(loan.remaining_balance)}.`
										: "Loan payment expenses you record come off this automatically, from the date paid."
								}
							/>
						)}
					</form.AppField>
					<form.AppField name="annualInterestRatePercent">
						{(field) => (
							<field.NumberField
								label="Annual interest rate"
								description="Enter a percentage, such as 5.25 for 5.25%."
								min={0}
								max={100}
								step={0.01}
							/>
						)}
					</form.AppField>
					<form.AppField name="paymentAmount">
						{(field) => (
							<field.CurrencyField
								currency={currency}
								label="Planned monthly payment"
							/>
						)}
					</form.AppField>
					<form.FormError />
					<div className="flex justify-end gap-2">
						<form.ResetButton />
						<form.SubmitButton>
							{loan ? "Save changes" : "Add loan"}
						</form.SubmitButton>
					</div>
				</FieldGroup>
			</form.Form>
		</form.AppForm>
	);
}
