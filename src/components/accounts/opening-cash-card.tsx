import { toast } from "sonner";
import { z } from "zod";
import { useAppForm } from "#/components/form/use-app-form";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import { canWrite } from "#/database/accounts/roles";
import { useSetOpeningCashBalance } from "#/hooks/accounts/use-account-management";

/**
 * Validates that a starting balance is a non-negative whole number of cents
 * within JavaScript's safe integer range.
 */
const openingCashSchema = z.object({
	amount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

/** Properties needed to display and update an account's starting cash. */
interface OpeningCashCardProps {
	/** Account whose initial cash balance is being managed. */
	account: UserAccountRow;
}

/**
 * Displays or edits the account's starting cash, which the dashboard's Total
 * money and Net worth and the reports' net worth add in.
 * <p>
 * Members with write access can save a balance; other members see its formatted
 * value without an edit form.
 *
 * @param account Account whose starting cash balance is shown.
 * @returns The starting-cash card for the account.
 * @author Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 */
export function OpeningCashCard({ account }: OpeningCashCardProps) {
	const setBalance = useSetOpeningCashBalance(account.id);

	/**
	 * Saves a validated starting balance and notifies the user on success.
	 *
	 * @param amount Starting cash in whole cents.
	 * @returns A promise that resolves after the balance is saved.
	 */
	async function saveStartingBalance(amount: number): Promise<void> {
		await setBalance.mutateAsync(amount);
		toast.success("Starting cash balance saved");
	}

	const form = useAppForm({
		defaultValues: { amount: account.opening_cash_balance },
		validators: { onSubmit: openingCashSchema },
		onSubmit: async ({ value }) => {
			await saveStartingBalance(value.amount);
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Starting cash · {account.name}</CardTitle>
			</CardHeader>
			<CardContent>
				<p className="mb-4 text-sm text-muted-foreground">
					Enter the cash balance {account.name} had when you began tracking.
					Recorded income and expenses are added to or subtracted from it for
					Total money and Net worth on the dashboard and in reports. To set
					another account's starting cash, switch accounts in the sidebar.
				</p>
				{canWrite(account.role) ? (
					<form.AppForm>
						<form.Form>
							<FieldGroup>
								<form.AppField name="amount">
									{(field) => (
										<field.CurrencyField
											currency={account.base_currency}
											label="Starting balance"
										/>
									)}
								</form.AppField>
								<form.FormError />
								<form.SubmitButton>Save balance</form.SubmitButton>
							</FieldGroup>
						</form.Form>
					</form.AppForm>
				) : (
					<p className="font-medium">
						{new Intl.NumberFormat(undefined, {
							style: "currency",
							currency: account.base_currency,
						}).format(account.opening_cash_balance / 100)}
					</p>
				)}
			</CardContent>
		</Card>
	);
}
