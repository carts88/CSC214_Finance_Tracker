import { Skeleton } from "#/components/ui/skeleton";

/**
 * Shows placeholder rows while the expense table is loading.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The expense table loading skeleton.
 */
export function ExpenseTableSkeleton() {
	return (
		<div className="flex flex-col gap-3">
			{Array.from({ length: 5 }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
				<Skeleton key={i} className="h-8 w-full" />
			))}
		</div>
	);
}
