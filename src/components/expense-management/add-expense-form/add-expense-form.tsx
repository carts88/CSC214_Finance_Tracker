import { useStore } from "@tanstack/react-form";
import { format } from "date-fns";
import { z } from "zod";
import { categoryOptions as assetCategoryOptions } from "#/components/asset-management/utils/asset.utils";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldGroup } from "#/components/ui/field";
import type { ExpenseRow } from "#/database/expenses/queries.expenses";
import {
	type ExpenseValues,
	expenseAssetSchema,
	expenseValuesSchema,
} from "#/database/expenses/schemas.expenses";
import { FREQUENCIES } from "#/database/schemas.recurrence";
import { useSaveExpense } from "#/hooks/expenses/use-expenses";
import { useLoans } from "#/hooks/loans/use-loans";
import { useMoney } from "#/hooks/use-money";
import {
	categoryOptions,
	loanCategoryValue,
	loanIdFromCategoryValue,
} from "../utils/expense.utils";

/**
 * The expense fields plus the "Is this an asset?" toggle. The asset's name
 * and category are only checked while the toggle is on.
 */
const expenseFormSchema = expenseValuesSchema
	.extend({
		isAsset: z.boolean(),
		assetName: z.string(),
		assetCategory: z.string(),
	})
	.superRefine((values, ctx) => {
		if (!values.isAsset) return;
		const asset = expenseAssetSchema.safeParse({
			name: values.assetName,
			category: values.assetCategory,
		});
		for (const issue of asset.error?.issues ?? []) {
			ctx.addIssue({
				code: "custom",
				message: issue.message,
				path: [issue.path[0] === "name" ? "assetName" : "assetCategory"],
			});
		}
	});

type ExpenseFormValues = z.input<typeof expenseFormSchema>;

interface AddExpenseFormProps {
	accountId: string;
	/** The account's base currency; amounts are entered in it. */
	currency: string;
	expense?: ExpenseRow;
	onSaved?: (expense: ExpenseRow) => void;
}

/**
 * Creates a new expense, or edits `expense` when one is passed. Picking a
 * "Repeats" frequency makes it a recurring expense; editing a recurring
 * expense changes the whole series.
 *
 * The category list also offers the account's loans that still have a
 * balance left to pay. Picking one makes the expense a payment toward that
 * loan: each occurrence counts toward the loan's total paid from the date
 * it's paid. This is separate from the loan's planned monthly payment.
 * A payment can't be more than what's left on its date, and once the loan
 * is paid off its repeating payments stop (the server enforces both).
 *
 * A new one-off expense that isn't a loan payment can also be recorded as an
 * asset ("Is this an asset?"): the asset's value is what was paid, and it's
 * acquired on the expense's date.
 */
export function AddExpenseForm({
	accountId,
	currency,
	expense,
	onSaved,
}: AddExpenseFormProps) {
	const isEditing = Boolean(expense); // indicates whether the form is for editing an existing expense or creating a new one
	const saveExpense = useSaveExpense(accountId); // handles the logic for saving the expense, either creating a new one or updating an existing one
	const loans = useLoans(accountId);
	const money = useMoney(currency);
	// Loans not yet paid off. A loan whose payoff is only scheduled can still
	// take a payment: paying it off sooner stops its repeating payments.
	const payableLoans = (loans.data ?? []).filter(
		(loan) => loan.remaining_balance > 0 || loan.id === expense?.loan_id,
	);

	const defaultValues: ExpenseFormValues = {
		amount: expense?.amount ?? 0,
		occurredOn: expense?.occurred_on ?? format(new Date(), "yyyy-MM-dd"),
		// A loan payment's select value is `loan:<id>`; see categoryOptions.
		category: expense?.loan_id
			? loanCategoryValue(expense.loan_id)
			: (expense?.category ?? ""),
		description: expense?.description ?? "",
		frequency: expense?.frequency ?? "never",
		endDate: expense?.end_date ?? "",
		isAsset: false,
		assetName: "",
		assetCategory: "",
	};

	const form = useAppForm({
		defaultValues,
		validators: { onSubmit: expenseFormSchema },
		onSubmit: async ({ value, formApi }) => {
			// Errors thrown here show in <form.FormError />.
			const { isAsset, assetName, assetCategory, ...expenseValues } = value;
			const loanId = loanIdFromCategoryValue(value.category);
			const saved = await saveExpense.mutateAsync({
				...(expenseValues satisfies ExpenseValues),
				// For a loan payment the server sets the category to the loan's name.
				category: loanId
					? (loans.data?.find((loan) => loan.id === loanId)?.name ??
						expense?.category ??
						"Loan payment")
					: value.category,
				loanId,
				expenseId: expense?.id,
				asset: isAsset ? { name: assetName, category: assetCategory } : null,
			});
			if (!isEditing) formApi.reset();
			onSaved?.(saved);
		},
	});

	const repeats = useStore(
		form.store,
		(state) => state.values.frequency !== "never",
	);
	const selectedLoanId = useStore(form.store, (state) =>
		loanIdFromCategoryValue(state.values.category),
	);
	const selectedLoan = loans.data?.find((loan) => loan.id === selectedLoanId);
	const canBeAsset = !repeats && !selectedLoanId;
	const isAsset = useStore(form.store, (state) => state.values.isAsset);
	const loanHint = selectedLoanId
		? [
				selectedLoan &&
					`${money.format(selectedLoan.remaining_balance)} left on this loan today; a payment can't be more than what's left on its date.`,
				"Counts toward this loan's total paid, and comes off its balance, from the date paid. Separate from the loan's planned monthly payment.",
				repeats
					? "Repeats until the loan is paid off, then stops; a smaller final payment is added if needed."
					: "Paying the loan off stops its repeating payments.",
			]
				.filter(Boolean)
				.join(" ")
		: undefined;

	return (
		<form.AppForm>
			<form.Form>
				<FieldGroup>
					<form.AppField name="amount">
						{(field) => (
							<field.CurrencyField currency={currency} label="Amount" />
						)}
					</form.AppField>

					<form.AppField
						name="frequency"
						listeners={{
							// A one-off can't have an end date, and a repeating expense
							// can't be an asset; clear whichever no longer applies.
							onChange: ({ value }) => {
								if (value === "never") form.setFieldValue("endDate", "");
								else form.setFieldValue("isAsset", false);
							},
						}}
					>
						{(field) => (
							<field.SelectField
								label="Repeats"
								description={
									isEditing && repeats
										? "Changes apply to every occurrence in this series."
										: undefined
								}
								options={FREQUENCIES}
							/>
						)}
					</form.AppField>

					<form.AppField name="occurredOn">
						{(field) => (
							<field.DateField label={repeats ? "Starts on" : "Date"} />
						)}
					</form.AppField>

					{repeats && (
						<form.AppField name="endDate">
							{(field) => (
								<field.DateField
									label="Ends on"
									description="Optional. Leave empty to repeat until you stop it."
									placeholder="No end date"
								/>
							)}
						</form.AppField>
					)}

					<form.AppField
						name="category"
						listeners={{
							// A loan payment can't be an asset.
							onChange: ({ value }) => {
								if (loanIdFromCategoryValue(value)) {
									form.setFieldValue("isAsset", false);
								}
							},
						}}
					>
						{(field) => (
							<field.SelectField
								label="Category"
								placeholder="Pick a category"
								description={loanHint}
								options={categoryOptions(
									expense?.category,
									payableLoans,
									expense?.loan_id
										? { id: expense.loan_id, name: expense.category }
										: undefined,
								)}
							/>
						)}
					</form.AppField>

					<form.AppField name="description">
						{(field) => (
							<field.TextareaField
								label="Description"
								description="Optional"
								placeholder="What was this for?"
							/>
						)}
					</form.AppField>

					{!isEditing && (
						<form.AppField name="isAsset">
							{(field) => (
								<field.SwitchField
									label="Is this an asset?"
									disabled={!canBeAsset}
									description={
										canBeAsset
											? "Also adds it to your assets, valued at what you paid and acquired on this date."
											: "Only a one-off purchase that isn't a loan payment can be added as an asset."
									}
								/>
							)}
						</form.AppField>
					)}

					{isAsset && (
						<>
							<form.AppField name="assetName">
								{(field) => (
									<field.TextField
										label="Asset name"
										placeholder="e.g. 2019 Honda Civic"
									/>
								)}
							</form.AppField>
							<form.AppField name="assetCategory">
								{(field) => (
									<field.SelectField
										label="Asset category"
										placeholder="Pick a category"
										options={assetCategoryOptions()}
									/>
								)}
							</form.AppField>
						</>
					)}

					<form.FormError />

					<div className="flex justify-end gap-2">
						<form.ResetButton />
						<form.SubmitButton>
							{isEditing ? "Save changes" : "Add expense"}
						</form.SubmitButton>
					</div>
				</FieldGroup>
			</form.Form>
		</form.AppForm>
	);
}
