interface RecentTransactionWidgetProps {
	data: readonly unknown[];
}

/**
 * Shows whether recent transaction data is available and its row count.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Recent transaction rows used to display the count.
 * @returns The recent-transaction summary widget.
 */
export const RecentTransactionWidget = ({
	data,
}: RecentTransactionWidgetProps) => {
	return (
		<div className="flex flex-col gap-2">
			<h2 className="text-lg font-semibold">Recent Transactions</h2>
			<p className="text-sm text-muted-foreground">
				{data.length === 0
					? "No recent transactions."
					: `${data.length} recent transaction${data.length === 1 ? "" : "s"}.`}
			</p>
		</div>
	);
};
