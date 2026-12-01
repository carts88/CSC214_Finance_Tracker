import { useState } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "#/components/common/error-alert";
import { IncomeTable } from "#/components/income-management/income-table/income-table";
import { IncomeTableSkeleton } from "#/components/income-management/income-table/income-table-skeleton";
import { incomeRestoreValues } from "#/components/income-management/utils/income.utils";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import { canWrite } from "#/database/accounts/roles";
import type { IncomeRow } from "#/database/incomes/queries.incomes";
import {
	useIncomeMonthTotal,
	useIncomes,
	useRemoveIncome,
	useSaveIncome,
	useStopRecurringIncome,
} from "#/hooks/incomes/use-incomes";
import { IncomeFormSheet } from "./income-form-sheet";
import { IncomesEmptyState } from "./incomes-empty-state";

interface IIncomesCard {
	account: UserAccountRow;
	/** Ids of the checked rows; the page deletes them from the top toolbar. */
	selected: ReadonlySet<string>;
	onSelectedChange: (selected: Set<string>) => void;
}

/**
 * Loads and manages an account's income records and monthly total.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Account and selection state shared with the income table.
 * @returns The income card with its records, editor, and available actions.
 */
export function IncomesCard({
	account,
	selected,
	onSelectedChange,
}: IIncomesCard) {
	const incomes = useIncomes(account.id);
	const monthTotal = useIncomeMonthTotal(account.id);
	const removeIncome = useRemoveIncome(account.id);
	const saveIncome = useSaveIncome(account.id);
	const stopIncome = useStopRecurringIncome(account.id);
	// The income being edited in the sheet; adding happens from the toolbar.
	const [editing, setEditing] = useState<IncomeRow>();
	const editable = canWrite(account.role);

	function handleDelete(income: IncomeRow) {
		removeIncome.mutate(income.id, {
			onSuccess: () =>
				toast.success("Income deleted", {
					action: {
						label: "Undo",
						// Re-saving with the same id puts the row back.
						onClick: () =>
							saveIncome.mutate(incomeRestoreValues(income), {
								onError: () => toast.error("Couldn't restore the income"),
							}),
					},
				}),
			onError: (error) =>
				toast.error("Couldn't delete the income", {
					description: error.message,
				}),
		});
	}

	function handleStop(income: IncomeRow) {
		stopIncome.mutate(income.id, {
			onSuccess: (stopped) =>
				toast.success("Stopped repeating", {
					description: stopped.end_date
						? `Last occurrence: ${stopped.end_date}`
						: undefined,
					action: {
						label: "Undo",
						// Re-saving with the original end date resumes the series.
						onClick: () =>
							saveIncome.mutate(incomeRestoreValues(income), {
								onError: () => toast.error("Couldn't resume the income"),
							}),
					},
				}),
			onError: (error) =>
				toast.error("Couldn't stop the income", {
					description: error.message,
				}),
		});
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>{account.name} income</CardTitle>
				<CardDescription>
					{editable
						? "Edit, stop, and delete the income on this account."
						: "You have view-only access to this account."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{incomes.isPending ? (
					<IncomeTableSkeleton />
				) : incomes.isError ? (
					<ErrorAlert title="Couldn't load income" error={incomes.error} />
				) : incomes.data.length === 0 ? (
					<IncomesEmptyState />
				) : (
					<IncomeTable
						incomes={incomes.data}
						currency={account.base_currency}
						monthTotal={monthTotal}
						canEdit={editable}
						onEdit={setEditing}
						onDelete={handleDelete}
						onStop={handleStop}
						selected={selected}
						onSelectedChange={onSelectedChange}
					/>
				)}
			</CardContent>

			<IncomeFormSheet
				account={account}
				open={editing !== undefined}
				income={editing}
				onClose={() => setEditing(undefined)}
			/>
		</Card>
	);
}
