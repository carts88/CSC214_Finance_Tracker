import { Receipt } from "lucide-react";

/**
 * Explains that no expense records have been added yet.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The empty-state message for expense tracking.
 */
export function ExpensesEmptyState() {
	return (
		<div className="flex flex-col items-center gap-2 py-12 text-center">
			<Receipt className="size-10 text-muted-foreground" />
			<p className="font-medium">No expenses yet</p>
			<p className="text-sm text-muted-foreground">
				Expenses you add will show up here.
			</p>
		</div>
	);
}
