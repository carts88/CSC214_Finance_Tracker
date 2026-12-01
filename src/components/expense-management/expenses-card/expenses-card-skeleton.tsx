import { ExpenseTableSkeleton } from "#/components/expense-management/expense-table/expense-table-skeleton";
import { Card, CardContent, CardHeader } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";

/**
 * Shows the placeholder layout while account expenses are loading.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The expense card loading skeleton.
 */
export function ExpensesCardSkeleton() {
	return (
		<Card>
			<CardHeader>
				<Skeleton className="h-6 w-48" />
				<Skeleton className="h-4 w-72" />
			</CardHeader>
			<CardContent>
				<ExpenseTableSkeleton />
			</CardContent>
		</Card>
	);
}
